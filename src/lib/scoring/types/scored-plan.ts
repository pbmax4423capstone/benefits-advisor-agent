import { ExtractedPlan } from './extracted-plan'
import { CostScenario } from './cost-scenario'

export type ScoringDimension =
  | 'annual_cost_expected'
  | 'network_coverage'
  | 'drug_tier_coverage'
  | 'catastrophic_risk'

export interface ScoredPlan {
  readonly plan: ExtractedPlan
  readonly scenarios: {
    readonly bestCase: CostScenario
    readonly expected: CostScenario
    readonly worstCase: CostScenario
  }
  readonly dimensionScores: readonly DimensionScore[]
  readonly confidence: ConfidenceReport
}

export interface DimensionScore {
  readonly dimension: ScoringDimension
  readonly rawValue: number
  readonly normalizedScore: number
  readonly weight: number
  readonly weightedScore: number
  readonly rationale: string
}

export interface ConfidenceReport {
  readonly overallConfidence: number
  readonly perDimension: readonly DimensionConfidence[]
  readonly missingFields: readonly MissingField[]
  readonly confidenceNotes: readonly ConfidenceNote[]
}

export interface DimensionConfidence {
  readonly dimension: ScoringDimension
  readonly confidence: number
  readonly degradedBy: readonly string[]
}

export interface MissingField {
  readonly fieldPath: string
  readonly impact: 'high' | 'medium' | 'low'
  readonly fallbackUsed: string
}

export interface ConfidenceNote {
  readonly severity: 'info' | 'warning' | 'critical'
  readonly message: string
}
