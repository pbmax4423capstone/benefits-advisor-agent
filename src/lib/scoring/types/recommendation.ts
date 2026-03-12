import { ScoredPlan } from './scored-plan'
import { Assumption } from './cost-scenario'

export interface RankedRecommendation {
  readonly rankings: readonly PlanRanking[]
  readonly comparisonSummary: string
  readonly topPickRationale: string
  readonly allAssumptions: readonly Assumption[]
  readonly overallConfidence: number
  readonly generatedAt: string
}

export interface PlanRanking {
  readonly rank: number
  readonly plan: ScoredPlan
  readonly compositeScore: number
  readonly annualCostEstimate: number
  readonly costRange: CostRange
  readonly verdict: string
  readonly tradeoffs: readonly string[]
  readonly alerts: readonly string[]
}

export interface CostRange {
  readonly low: number
  readonly expected: number
  readonly high: number
}
