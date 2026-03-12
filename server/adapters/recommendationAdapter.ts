/**
 * recommendationAdapter — bridges RankedRecommendation (scoring engine) → UI Recommendation.
 *
 * The scoring engine returns rich data (scenarios, dimension scores, confidence).
 * This adapter distills it into what the UI needs for display.
 */

import type { RankedRecommendation, PlanRanking } from '../../../src/lib/scoring/types/recommendation.js'
import type { CostScenario, Assumption } from '../../../src/lib/scoring/types/cost-scenario.js'
import type {
  Recommendation,
  RankedPlan,
  PlanCostEstimate,
  CostBreakdownItem,
} from '../../src/types/index.js'
import type { Plan } from '../../src/types/index.js'

const PLAN_COLORS = ['amber', 'indigo', 'teal', 'purple', 'blue'] as const

/**
 * Convert the scoring engine output to the shape expected by the React UI.
 */
export function scoringToUIRecommendation(
  rec: RankedRecommendation,
  uiPlans: Plan[]
): Recommendation {
  const sorted = [...rec.rankings].sort((a, b) => a.rank - b.rank)
  const winner = sorted[0]
  const loser = sorted[sorted.length - 1]

  const topPickSavings = loser.annualCostEstimate - winner.annualCostEstimate

  const rankedPlans: RankedPlan[] = sorted.map((ranking, idx) => {
    const uiPlan = uiPlans.find((p) => p.id === ranking.plan.plan.id)
    const color = uiPlan?.color ?? PLAN_COLORS[idx % PLAN_COLORS.length]

    return {
      rank: ranking.rank,
      planId: ranking.plan.plan.id,
      planName: ranking.plan.plan.planName,
      planShortName: uiPlan?.shortName ?? ranking.plan.plan.planName,
      planColor: color,
      costEstimate: buildCostEstimate(ranking, ranking.plan.scenarios.expected),
      pros: extractPros(ranking),
      cons: extractCons(ranking),
      keyInsight: ranking.verdict,
      savingsVsWorst:
        idx === 0 ? topPickSavings : loser.annualCostEstimate - ranking.annualCostEstimate,
    }
  })

  return {
    rankedPlans,
    topPickId: winner.plan.plan.id,
    topPickSavings: Math.round(Math.max(topPickSavings, 0)),
    reasoning: rec.topPickRationale,
    assumptions: formatAssumptions(rec.allAssumptions as Assumption[]),
    confidenceLevel: confidenceToLevel(rec.overallConfidence),
    confidenceScore: Math.round(rec.overallConfidence * 100),
    disclaimer:
      'This analysis is based on extracted plan data and your self-reported information. ' +
      'Network status and formulary tiers must be verified with each carrier before enrolling. ' +
      'Cost estimates are projections — actual costs depend on how you use services. ' +
      'This tool does not constitute financial or benefits advice.',
  }
}

// ── Cost estimate builder ─────────────────────────────────────────────────────

function buildCostEstimate(ranking: PlanRanking, scenario: CostScenario): PlanCostEstimate {
  const breakdown: CostBreakdownItem[] = []

  breakdown.push({
    category: 'premium',
    label: 'Annual Premium',
    amount: Math.round(scenario.annualPremiumCost),
    note: `$${Math.round(scenario.annualPremiumCost / 12)}/month × 12`,
  })

  if (scenario.annualDeductibleSpend > 0) {
    breakdown.push({
      category: 'deductible',
      label: 'Deductible Exposure',
      amount: Math.round(scenario.annualDeductibleSpend),
      note: 'Estimated portion of deductible you will meet',
    })
  }

  // Drug costs from line items
  const drugTotal = Math.round(scenario.annualDrugCost)
  if (drugTotal > 0) {
    for (const drug of scenario.drugCostEstimates) {
      breakdown.push({
        category: 'drugs',
        label: `${drug.drugName} (Tier ${drug.assignedTier ?? '?'})`,
        amount: Math.round(drug.annualCost),
        note: `$${Math.round(drug.monthlyCost)}/month × 12${drug.mailOrderUsed ? ' (mail order)' : ''}`,
      })
    }
  }

  // Copay/coinsurance costs from service lines
  const copayTotal = Math.round(scenario.annualCopaySpend + scenario.annualCoinsuranceSpend)
  if (copayTotal > 0) {
    const visitLines = scenario.serviceLineEstimates.filter(
      (s) => s.patientResponsibility > 0
    )
    for (const svc of visitLines) {
      breakdown.push({
        category: 'copays',
        label: svc.serviceType,
        amount: Math.round(svc.patientResponsibility),
        note: `${svc.quantity} visit${svc.quantity !== 1 ? 's' : ''} × $${Math.round(svc.unitCost)}/visit`,
      })
    }
    if (!visitLines.length && copayTotal > 0) {
      breakdown.push({
        category: 'copays',
        label: 'Copays & Coinsurance',
        amount: copayTotal,
        note: 'Based on expected visit utilization',
      })
    }
  }

  return {
    planId: ranking.plan.plan.id,
    planName: ranking.plan.plan.planName,
    annualPremium: Math.round(scenario.annualPremiumCost),
    estimatedDeductible: Math.round(scenario.annualDeductibleSpend),
    estimatedDrugCosts: Math.round(scenario.annualDrugCost),
    estimatedCopays: Math.round(scenario.annualCopaySpend + scenario.annualCoinsuranceSpend),
    totalEstimatedCost: Math.round(scenario.totalAnnualCost),
    breakdown,
  }
}

// ── Pros / cons extraction ────────────────────────────────────────────────────

const PRO_KEYWORDS = [
  'lower', 'lowest', 'save', 'savings', 'covers', 'covered', 'in-network',
  'best', 'preferred', 'generic', 'accessible', 'broad', 'included', 'no cost',
]

const CON_KEYWORDS = [
  'higher', 'highest', 'cost', 'expensive', 'out-of-network', 'deductible',
  'limited', 'restricted', 'not covered', 'gap', 'risk', 'oop max', 'premium',
]

function extractPros(ranking: PlanRanking): string[] {
  const pros: string[] = []
  for (const t of ranking.tradeoffs) {
    const lower = t.toLowerCase()
    if (PRO_KEYWORDS.some((kw) => lower.includes(kw))) {
      pros.push(t)
    }
  }
  // Also pull from dimension scores for high performers
  for (const ds of ranking.plan.dimensionScores) {
    if (ds.normalizedScore >= 0.8 && ds.rationale) {
      pros.push(ds.rationale)
    }
  }
  return pros.slice(0, 5)
}

function extractCons(ranking: PlanRanking): string[] {
  const cons: string[] = [...ranking.alerts]
  for (const t of ranking.tradeoffs) {
    const lower = t.toLowerCase()
    if (CON_KEYWORDS.some((kw) => lower.includes(kw))) {
      cons.push(t)
    }
  }
  return cons.slice(0, 4)
}

// ── Confidence mapping ────────────────────────────────────────────────────────

function confidenceToLevel(score: number): Recommendation['confidenceLevel'] {
  if (score >= 0.8) return 'high'
  if (score >= 0.5) return 'medium'
  return 'low'
}

// ── Assumption formatter ──────────────────────────────────────────────────────

function formatAssumptions(assumptions: Assumption[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []

  for (const a of assumptions) {
    if (!seen.has(a.description)) {
      seen.add(a.description)
      const impact = a.impactIfWrong !== 'low' ? ` [${a.impactIfWrong} impact if wrong]` : ''
      result.push(`${a.description}${impact}`)
    }
  }

  return result.slice(0, 8)
}

// ── Chat context builder ──────────────────────────────────────────────────────
/**
 * Build a plain-text summary of the recommendation for use as Claude chat context.
 */
export function buildChatContext(
  rec: Recommendation,
  uiPlans: Plan[]
): string {
  const planLines = rec.rankedPlans.map((rp) => {
    const plan = uiPlans.find((p) => p.id === rp.planId)
    return [
      `## ${rp.planName} (Rank #${rp.rank})`,
      `- Monthly Premium: $${plan?.monthlyPremium ?? '?'}`,
      `- Deductible: $${plan?.deductible.individual.toLocaleString() ?? '?'}`,
      `- OOP Max: $${plan?.outOfPocketMax.individual.toLocaleString() ?? '?'}`,
      `- Specialist Copay: $${plan?.copays.specialist ?? '0 (after deductible)'}`,
      `- Drug Tiers: T1=$${plan?.drugTiers.tier1.copayRetail}, T2=$${plan?.drugTiers.tier2.copayRetail}, T3=$${plan?.drugTiers.tier3.copayRetail}`,
      `- Estimated Annual Total: $${rp.costEstimate.totalEstimatedCost.toLocaleString()}`,
      `- Pros: ${rp.pros.join('; ')}`,
      `- Cons: ${rp.cons.join('; ')}`,
    ].join('\n')
  })

  return planLines.join('\n\n')
}
