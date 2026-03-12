/**
 * POST /api/chat
 *
 * Context-aware Q&A powered by Claude. Receives the full plan context
 * and user profile so every answer references the user's actual situation.
 *
 * Request body:
 *   {
 *     message: string
 *     history: { role: 'user' | 'assistant'; content: string }[]
 *     planContext: string        // Pre-formatted plan summary (from recommend response)
 *     userSummary: string        // Human-readable profile summary
 *     topPick: string            // Winning plan name
 *     topPickSavings: number
 *   }
 *
 * Response: { reply: string }
 */

import { Router, Request, Response, NextFunction } from 'express'
import { chatWithContext, type ChatContext } from '../services/claude.js'
import type { UserProfile, Recommendation } from '../../src/types/index.js'

export const chatRouter = Router()

chatRouter.post(
  '/',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const {
        message,
        history = [],
        planContext,
        userSummary,
        topPick,
        topPickSavings,
      } = req.body as {
        message: string
        history: { role: 'user' | 'assistant'; content: string }[]
        planContext: string
        userSummary: string
        topPick: string
        topPickSavings: number
      }

      if (!message?.trim()) {
        return res.status(400).json({ error: 'Message is required' })
      }
      if (!planContext) {
        return res.status(400).json({ error: 'Plan context is required' })
      }

      const context: ChatContext = {
        planSummary: planContext,
        userSummary: userSummary ?? 'No profile summary provided.',
        topPick: topPick ?? 'the recommended plan',
        topPickSavings: topPickSavings ?? 0,
      }

      const reply = await chatWithContext(message, history, context)

      res.json({ reply })
    } catch (err) {
      next(err)
    }
  }
)

// ── Helper: build user summary string ───────────────────────────────────────
// Used by the frontend to pre-format context before calling /api/chat.

export function buildUserSummary(
  profile: UserProfile,
  recommendation: Recommendation
): string {
  const docLines = profile.doctors
    .map((d) => {
      const topPlanStatus = recommendation.rankedPlans[0]?.planId
        ? d.networkStatus[recommendation.rankedPlans[0].planId] ?? 'unknown'
        : 'unknown'
      return `- ${d.name} (${d.specialty}, ${d.visitsPerYear}/yr) — ${topPlanStatus} on recommended plan`
    })
    .join('\n')

  const rxLines = profile.prescriptions
    .map((rx) => {
      const topPlanTier = rx.tierByPlan[recommendation.rankedPlans[0]?.planId ?? '']
      return `- ${rx.name} ${rx.dosage}: Tier ${topPlanTier ?? '?'} on recommended plan`
    })
    .join('\n')

  return [
    `Name: ${profile.name}, Age: ${profile.age}`,
    `Medical use expectation: ${profile.expectedMedicalUse}`,
    `\nDoctors:\n${docLines || 'None listed'}`,
    `\nPrescriptions:\n${rxLines || 'None listed'}`,
    profile.anticipatedEvents?.length
      ? `\nAnticipated events: ${profile.anticipatedEvents.join(', ')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n')
}
