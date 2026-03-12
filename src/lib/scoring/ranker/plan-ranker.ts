import { ExtractedPlan } from '../types/extracted-plan'
import { UserProfile } from '../types/user-profile'
import { ScoredPlan, DimensionScore, ScoringDimension } from '../types/scored-plan'
import { RankedRecommendation, PlanRanking, CostRange } from '../types/recommendation'
import { Assumption } from '../types/cost-scenario'
import { DIMENSION_WEIGHTS } from '../constants'
import { runAllScenarios } from './scenario-runner'
import { calcNetworkCoverage, calcCatastrophicRisk } from '../calculators'
import { detectMissingFields, buildConfidenceReport } from '../confidence'
import { generateVerdict, generateTradeoffs, generateAlerts, generateComparisonSummary, generateTopPickRationale } from '../explanation/explanation-generator'

/**
 * Normalize a raw value to a 0-100 score where higher = better for the user.
 * For cost dimensions: lower cost = higher score.
 * For coverage dimensions: higher fraction = higher score.
 */
function normalizeCostScore(value: number, allValues: readonly number[]): number {
  const min = Math.min(...allValues)
  const max = Math.max(...allValues)
  if (max === min) return 100
  // Invert: lower cost scores higher.
  return Math.round(((max - value) / (max - min)) * 100)
}

function normalizeCoverageScore(fraction: number): number {
  return Math.round(fraction * 100)
}

function scorePlan(
  plan: ExtractedPlan,
  profile: UserProfile,
  allExpectedCosts: readonly number[],
  allOopMaxExposures: readonly number[],
  allDrugCosts: readonly number[],
): ScoredPlan {
  const scenarios = runAllScenarios(plan, profile)
  const networkResult = calcNetworkCoverage(plan, profile.doctors)
  const riskResult = calcCatastrophicRisk(plan, profile)
  const missingFields = detectMissingFields(plan)
  const confidence = buildConfidenceReport(plan, missingFields, profile)
  const weights = DIMENSION_WEIGHTS[profile.riskTolerance]

  const expectedCost = scenarios.expected.totalAnnualCost
  const drugCost = scenarios.expected.annualDrugCost

  const costNormalized = normalizeCostScore(expectedCost, allExpectedCosts)
  const networkNormalized = normalizeCoverageScore(networkResult.coverageScore)
  const drugNormalized = normalizeCostScore(drugCost, allDrugCosts)
  const riskNormalized = normalizeCostScore(riskResult.oopMaxExposure, allOopMaxExposures)

  const dimensionScores: readonly DimensionScore[] = [
    {
      dimension: 'annual_cost_expected',
      rawValue: expectedCost,
      normalizedScore: costNormalized,
      weight: weights['annual_cost_expected'],
      weightedScore: costNormalized * weights['annual_cost_expected'],
      rationale: `Estimated annual total cost $${expectedCost.toLocaleString()}`,
    },
    {
      dimension: 'network_coverage',
      rawValue: networkResult.coverageScore,
      normalizedScore: networkNormalized,
      weight: weights['network_coverage'],
      weightedScore: networkNormalized * weights['network_coverage'],
      rationale: networkResult.unknownDoctors.length > 0
        ? `${networkResult.inNetworkDoctors.length} doctors confirmed in-network; ${networkResult.unknownDoctors.length} could not be verified`
        : `${Math.round(networkResult.coverageScore * 100)}% of visit-weighted doctors in-network`,
    },
    {
      dimension: 'drug_tier_coverage',
      rawValue: drugCost,
      normalizedScore: drugNormalized,
      weight: weights['drug_tier_coverage'],
      weightedScore: drugNormalized * weights['drug_tier_coverage'],
      rationale: `Estimated annual drug cost $${drugCost.toLocaleString()}`,
    },
    {
      dimension: 'catastrophic_risk',
      rawValue: riskResult.oopMaxExposure,
      normalizedScore: riskNormalized,
      weight: weights['catastrophic_risk'],
      weightedScore: riskNormalized * weights['catastrophic_risk'],
      rationale: `Worst-case OOP max exposure $${riskResult.oopMaxExposure.toLocaleString()}`,
    },
  ]

  return {
    plan,
    scenarios,
    dimensionScores,
    confidence,
  }
}

function compositeScore(scored: ScoredPlan): number {
  return Math.round(
    scored.dimensionScores.reduce((sum, d) => sum + d.weightedScore, 0),
  )
}

export function rankPlans(
  plans: readonly ExtractedPlan[],
  profile: UserProfile,
): RankedRecommendation {
  if (plans.length === 0) {
    throw new Error('At least one plan is required for ranking.')
  }

  // First pass: collect raw values for normalization across all plans.
  const quickScenarios = plans.map((p) => runAllScenarios(p, profile))
  const allExpectedCosts = quickScenarios.map((s) => s.expected.totalAnnualCost)
  const allDrugCosts = quickScenarios.map((s) => s.expected.annualDrugCost)
  const allOopMaxExposures = plans.map((p) => calcCatastrophicRisk(p, profile).oopMaxExposure)

  // Second pass: score each plan.
  const scoredPlans = plans.map((plan) =>
    scorePlan(plan, profile, allExpectedCosts, allOopMaxExposures, allDrugCosts),
  )

  // Sort descending by composite score.
  const sorted = [...scoredPlans].sort((a, b) => compositeScore(b) - compositeScore(a))

  const rankings: PlanRanking[] = sorted.map((scored, index) => {
    const rank = index + 1
    const composite = compositeScore(scored)
    const expected = scored.scenarios.expected.totalAnnualCost

    const costRange: CostRange = {
      low: scored.scenarios.bestCase.totalAnnualCost,
      expected,
      high: scored.scenarios.worstCase.totalAnnualCost,
    }

    return {
      rank,
      plan: scored,
      compositeScore: composite,
      annualCostEstimate: expected,
      costRange,
      verdict: generateVerdict(scored, rank, profile),
      tradeoffs: generateTradeoffs(scored, sorted),
      alerts: generateAlerts(scored, profile),
    }
  })

  // Aggregate all assumptions across all plans, deduplicated by description.
  const seenDescriptions = new Set<string>()
  const allAssumptions: Assumption[] = []
  for (const ranked of rankings) {
    const planAssumptions = [
      ...ranked.plan.scenarios.expected.assumptions,
      ...ranked.plan.scenarios.expected.drugCostEstimates.flatMap((d) => d.assumptions),
    ]
    for (const a of planAssumptions) {
      if (!seenDescriptions.has(a.description)) {
        seenDescriptions.add(a.description)
        allAssumptions.push(a)
      }
    }
  }

  const overallConfidence =
    rankings.reduce((sum, r) => sum + r.plan.confidence.overallConfidence, 0) / rankings.length

  return {
    rankings,
    comparisonSummary: generateComparisonSummary(rankings, profile),
    topPickRationale: generateTopPickRationale(rankings[0], profile),
    allAssumptions,
    overallConfidence: Math.round(overallConfidence * 100) / 100,
    generatedAt: new Date().toISOString(),
  }
}
