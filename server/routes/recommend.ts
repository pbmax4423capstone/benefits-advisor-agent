/**
 * POST /api/recommend
 *
 * Runs the deterministic scoring engine on extracted plans + user profile.
 *
 * Request body:
 *   {
 *     plans: Plan[]           // UI Plan objects (or ExtractedPlan if available)
 *     extractedPlans?: ExtractedPlan[]   // Raw extracted plans (preferred)
 *     profile: UIUserProfile
 *   }
 *
 * Response: { recommendation: Recommendation, warnings: string[] }
 */

import { Router, Request, Response, NextFunction } from 'express'
import { scorePlans } from '../../../src/lib/scoring/index.js'
import type { ExtractedPlan } from '../../../src/lib/scoring/types/extracted-plan.js'
import type { UserProfile as UIUserProfile, Plan as UIPlan } from '../../src/types/index.js'
import { uiToScoringProfile, resolveNetworkStatus } from '../adapters/profileAdapter.js'
import { scoringToUIRecommendation, buildChatContext } from '../adapters/recommendationAdapter.js'
import { uiPlanToExtracted } from '../adapters/planAdapter.js'

export const recommendRouter = Router()

recommendRouter.post(
  '/',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { plans, extractedPlans: rawExtracted, profile } = req.body as {
        plans: UIPlan[]
        extractedPlans?: ExtractedPlan[]
        profile: UIUserProfile
      }

      if (!plans?.length) {
        return res.status(400).json({ error: 'At least one plan is required' })
      }
      if (!profile) {
        return res.status(400).json({ error: 'User profile is required' })
      }

      // ── 1. Get ExtractedPlan[] ──────────────────────────────────────────
      // Prefer raw extracted plans (more complete). Fall back to adapting UI plans.
      const extractedPlans: ExtractedPlan[] =
        rawExtracted?.length
          ? rawExtracted
          : plans.map((p) => uiPlanToExtracted(p))

      // ── 2. Resolve network status (fuzzy match doctors against providers) ─
      const networkStatusMap = resolveNetworkStatus(profile.doctors, extractedPlans)

      // Update doctors with resolved network status
      const profileWithNetwork: UIUserProfile = {
        ...profile,
        doctors: profile.doctors.map((doc) => ({
          ...doc,
          networkStatus: networkStatusMap[doc.id] ?? doc.networkStatus,
        })),
      }

      // ── 3. Adapt profile to scoring engine format ───────────────────────
      const scoringProfile = uiToScoringProfile(profileWithNetwork)

      // ── 4. Run scoring engine ───────────────────────────────────────────
      const { recommendation: rankedRec, validationWarnings } = scorePlans({
        plans: extractedPlans,
        profile: scoringProfile,
      })

      // ── 5. Adapt recommendation to UI shape ────────────────────────────
      const uiRecommendation = scoringToUIRecommendation(rankedRec, plans)

      // ── 6. Build chat context for future chat requests ─────────────────
      const chatContext = buildChatContext(uiRecommendation, plans)

      res.json({
        recommendation: uiRecommendation,
        updatedProfile: profileWithNetwork,  // Return profile with resolved network status
        chatContext,                          // Store client-side for chat API
        warnings: validationWarnings,
      })
    } catch (err) {
      next(err)
    }
  }
)
