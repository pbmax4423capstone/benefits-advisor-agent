/**
 * Open Enrollment Plan Scoring & Recommendation Engine
 *
 * Public API — single entry point for the entire scoring pipeline.
 *
 * Usage:
 *   import { scorePlans } from '@/lib/scoring'
 *   const result = scorePlans(extractedPlans, userProfile)
 *
 * The function is deterministic: same inputs always produce the same output.
 * No network calls, no AI inference. AI (Claude) is used upstream only for
 * PDF extraction and is not involved in scoring or cost math.
 */

import { ExtractedPlan } from './types/extracted-plan'
import { UserProfile } from './types/user-profile'
import { RankedRecommendation } from './types/recommendation'
import { validatePlan } from './validators/plan-validator'
import { validateProfile } from './validators/profile-validator'
import { rankPlans } from './ranker/plan-ranker'

export interface ScoringInput {
  readonly plans: readonly ExtractedPlan[]
  readonly profile: UserProfile
}

export interface ScoringOutput {
  readonly recommendation: RankedRecommendation
  readonly validationWarnings: readonly string[]
}

/**
 * Score and rank a set of extracted health plans for a given user profile.
 *
 * @throws {Error} if any plan fails hard validation or the profile is invalid.
 */
export function scorePlans(input: ScoringInput): ScoringOutput {
  const { plans, profile } = input
  const allWarnings: string[] = []

  // Validate profile.
  const profileValidation = validateProfile(profile)
  if (!profileValidation.valid) {
    throw new Error(
      `Invalid user profile: ${profileValidation.errors.join('; ')}`,
    )
  }
  allWarnings.push(...profileValidation.warnings)

  // Validate each plan.
  const validPlans: ExtractedPlan[] = []
  for (const plan of plans) {
    const planValidation = validatePlan(plan)
    if (!planValidation.valid) {
      throw new Error(
        `Plan "${plan.planName ?? plan.id}" failed validation: ${planValidation.errors.join('; ')}`,
      )
    }
    allWarnings.push(...planValidation.warnings.map((w) => `[${plan.planName}] ${w}`))
    validPlans.push(plan)
  }

  const recommendation = rankPlans(validPlans, profile)

  return {
    recommendation,
    validationWarnings: allWarnings,
  }
}

// Re-export all types for consumers.
export type { ExtractedPlan } from './types/extracted-plan'
export type {
  MonthlyPremium,
  DeductibleStructure,
  OopMaxStructure,
  CopaySchedule,
  CoinsuranceSchedule,
  DrugFormulary,
  DrugTier,
  NetworkProvider,
} from './types/extracted-plan'
export type { UserProfile, Doctor, Prescription, UtilizationExpectation, PlannedProcedure } from './types/user-profile'
export type { RankedRecommendation, PlanRanking, CostRange } from './types/recommendation'
export type { ScoredPlan, DimensionScore, ConfidenceReport, ScoringDimension } from './types/scored-plan'
export type { CostScenario, ServiceLineEstimate, DrugCostEstimate, Assumption, ScenarioType } from './types/cost-scenario'
export type { ValidationResult } from './validators/plan-validator'
export type { ProfileValidationResult } from './validators/profile-validator'
