import { ScoredPlan } from '../types/scored-plan'
import { PlanRanking } from '../types/recommendation'
import { UserProfile } from '../types/user-profile'

const fmt = (n: number) => `$${n.toLocaleString()}`

/**
 * Generate a short verdict sentence for a plan's rank card.
 * Examples: "Best overall value for your prescriptions and doctors"
 */
export function generateVerdict(
  scored: ScoredPlan,
  rank: number,
  profile: UserProfile,
): string {
  const drugScore = scored.dimensionScores.find((d) => d.dimension === 'drug_tier_coverage')
  const networkScore = scored.dimensionScores.find((d) => d.dimension === 'network_coverage')
  const costScore = scored.dimensionScores.find((d) => d.dimension === 'annual_cost_expected')
  const riskScore = scored.dimensionScores.find((d) => d.dimension === 'catastrophic_risk')

  if (rank === 1) {
    const strengths: string[] = []
    if ((drugScore?.normalizedScore ?? 0) >= 80) strengths.push('lowest drug costs')
    if ((networkScore?.normalizedScore ?? 0) >= 80) strengths.push('strongest network coverage')
    if ((costScore?.normalizedScore ?? 0) >= 80) strengths.push('lowest annual cost')
    if (strengths.length === 0) strengths.push('best overall balance of cost and coverage')
    return `Best overall value: ${strengths.join(' and ')}`
  }

  if (rank === 2) {
    if ((riskScore?.normalizedScore ?? 0) >= 80) {
      return `Runner-up — lowest catastrophic risk with ${fmt(scored.plan.outOfPocketMax.individual)} OOP max`
    }
    const costDiff = Math.round(
      scored.scenarios.expected.totalAnnualCost -
        scored.scenarios.expected.totalAnnualCost,
    )
    return `Runner-up — similar cost profile with different coverage trade-offs`
  }

  const issues: string[] = []
  if ((drugScore?.normalizedScore ?? 100) < 50) issues.push('higher drug costs')
  if ((networkScore?.normalizedScore ?? 100) < 50) issues.push('weaker network match')
  if ((costScore?.normalizedScore ?? 100) < 50) issues.push('higher annual cost')

  if (issues.length > 0) {
    return `Not recommended — ${issues.join(' and ')} compared to other options`
  }

  return `Option ${rank} — comparable coverage, higher overall cost`
}

/**
 * Generate 2-4 trade-off bullet points comparing this plan to others.
 */
export function generateTradeoffs(
  scored: ScoredPlan,
  allScored: readonly ScoredPlan[],
): string[] {
  const tradeoffs: string[] = []
  const others = allScored.filter((s) => s.plan.id !== scored.plan.id)
  if (others.length === 0) return []

  const myExpected = scored.scenarios.expected.totalAnnualCost
  const avgOtherExpected =
    others.reduce((sum, s) => sum + s.scenarios.expected.totalAnnualCost, 0) / others.length
  const costDiff = Math.round(myExpected - avgOtherExpected)

  if (Math.abs(costDiff) > 200) {
    tradeoffs.push(
      costDiff < 0
        ? `${fmt(Math.abs(costDiff))}/year cheaper than average of other plans`
        : `${fmt(costDiff)}/year more expensive than average of other plans`,
    )
  }

  const myDrug = scored.scenarios.expected.annualDrugCost
  const avgOtherDrug =
    others.reduce((sum, s) => sum + s.scenarios.expected.annualDrugCost, 0) / others.length
  const drugDiff = Math.round(myDrug - avgOtherDrug)

  if (Math.abs(drugDiff) > 100) {
    tradeoffs.push(
      drugDiff < 0
        ? `Drug costs ${fmt(Math.abs(drugDiff))}/year lower — favorable formulary tier placement`
        : `Drug costs ${fmt(drugDiff)}/year higher — check formulary tier for your medications`,
    )
  }

  const myOop = scored.plan.outOfPocketMax.individual
  const avgOtherOop =
    others.reduce((sum, s) => sum + s.plan.outOfPocketMax.individual, 0) / others.length
  const oopDiff = Math.round(myOop - avgOtherOop)

  if (Math.abs(oopDiff) > 500) {
    tradeoffs.push(
      oopDiff < 0
        ? `Lower OOP max (${fmt(myOop)}) — better protection against high-cost events`
        : `Higher OOP max (${fmt(myOop)}) — more exposure if a major health event occurs`,
    )
  }

  // Network type trade-off.
  if (scored.plan.planType === 'HMO') {
    tradeoffs.push('HMO plan — requires referrals for specialists; no out-of-network coverage')
  } else if (scored.plan.planType === 'PPO') {
    tradeoffs.push('PPO plan — flexible specialist access without referrals; higher premiums typical')
  } else if (scored.plan.planType === 'HDHP') {
    const hsa = scored.plan.employerHsaContribution
    tradeoffs.push(
      hsa && hsa > 0
        ? `HDHP with ${fmt(hsa)}/year employer HSA contribution — offsets higher deductible`
        : 'HDHP — higher deductible before benefits apply; best if you are generally healthy',
    )
  }

  return tradeoffs.slice(0, 4)
}

/**
 * Generate actionable alert strings (network warnings, prior auth, etc.).
 */
export function generateAlerts(
  scored: ScoredPlan,
  profile: UserProfile,
): string[] {
  const alerts: string[] = []
  const networkDim = scored.dimensionScores.find((d) => d.dimension === 'network_coverage')

  // Out-of-network doctor alerts.
  const networkNote = scored.confidence.confidenceNotes.find(
    (n) => n.message.includes('provider directory'),
  )
  if (networkNote) {
    for (const doctor of profile.doctors) {
      alerts.push(`Verify ${doctor.name} (${doctor.specialty}) is in-network — could not confirm from plan document`)
    }
  }

  // Prior auth alerts for drugs.
  for (const rx of profile.prescriptions) {
    if (rx.requiresPriorAuth) {
      alerts.push(`${rx.drugName} may require prior authorization — confirm with plan before enrolling`)
    }
    // Check formulary tier flags.
    if (scored.plan.drugFormulary) {
      const tierDef = scored.plan.drugFormulary.tiers.find((t) =>
        t.tierNumber === (rx.tierOverride ?? (rx.genericAvailable ? 1 : 2)),
      )
      if (tierDef?.requiresPriorAuth) {
        alerts.push(`${rx.drugName} is on a tier that requires prior authorization under this plan`)
      }
    }
  }

  // Low confidence alert.
  if (scored.confidence.overallConfidence < 0.5) {
    alerts.push('Low data confidence — several plan fields were missing from the uploaded document. Review plan details carefully.')
  }

  // HDHP cash flow alert.
  if (scored.plan.planType === 'HDHP' && scored.plan.deductible.individual >= 2000) {
    alerts.push(
      `High deductible plan — you'll pay the first ${fmt(scored.plan.deductible.individual)} before coverage begins. Ensure you have funds available.`,
    )
  }

  return alerts
}

/**
 * Generate a 2-3 sentence plain-English summary of the comparison.
 */
export function generateComparisonSummary(
  rankings: readonly PlanRanking[],
  profile: UserProfile,
): string {
  if (rankings.length === 0) return ''

  const top = rankings[0]
  const topName = top.plan.plan.planName
  const topCost = fmt(top.annualCostEstimate)
  const costRange = `${fmt(top.costRange.low)}–${fmt(top.costRange.high)}`

  const rxCount = profile.prescriptions.length
  const doctorCount = profile.doctors.length

  let summary = `Based on your ${doctorCount} doctor${doctorCount !== 1 ? 's' : ''} and ${rxCount} prescription${rxCount !== 1 ? 's' : ''}, **${topName}** scores highest with an estimated annual cost of ${topCost} (range: ${costRange}).`

  if (rankings.length > 1) {
    const second = rankings[1]
    const diff = Math.abs(top.annualCostEstimate - second.annualCostEstimate)
    if (diff > 200) {
      summary += ` It saves approximately ${fmt(diff)}/year vs. ${second.plan.plan.planName}.`
    } else {
      summary += ` ${second.plan.plan.planName} is a close alternative within ${fmt(diff)}/year.`
    }
  }

  summary += ` Verify all estimates with your HR department before the enrollment deadline. These figures are estimates based on your stated utilization and available plan data.`

  return summary
}

/**
 * Generate the detailed rationale for the top-ranked plan.
 */
export function generateTopPickRationale(
  topRanking: PlanRanking | undefined,
  profile: UserProfile,
): string {
  if (!topRanking) return ''

  const scored = topRanking.plan
  const plan = scored.plan
  const drugCosts = scored.scenarios.expected.drugCostEstimates

  const lines: string[] = []

  lines.push(`**Why ${plan.planName} is the top pick:**`)

  // Drug cost rationale.
  if (drugCosts.length > 0) {
    const totalDrug = drugCosts.reduce((s, d) => s + d.annualCost, 0)
    lines.push(
      `Your prescriptions (${drugCosts.map((d) => d.drugName).join(', ')}) are estimated at ${fmt(Math.round(totalDrug))}/year under this plan.`,
    )
    for (const drug of drugCosts) {
      const tier = drug.assignedTier != null ? `Tier ${drug.assignedTier}` : 'unknown tier'
      lines.push(`  • ${drug.drugName}: ${tier}, ~${fmt(Math.round(drug.monthlyCost))}/month`)
    }
  }

  // Network rationale.
  const netDim = scored.dimensionScores.find((d) => d.dimension === 'network_coverage')
  if (netDim) {
    lines.push(`Network coverage score: ${netDim.normalizedScore}/100 (${netDim.rationale})`)
  }

  // OOP max.
  lines.push(
    `Out-of-pocket maximum: ${fmt(plan.outOfPocketMax.individual)}/year — worst-case total cost ${fmt(topRanking.costRange.high)}/year.`,
  )

  lines.push(
    `**Important:** These are estimates. Actual costs depend on final negotiated rates, actual utilization, and network status at time of service. Confirm with your HR department before enrolling.`,
  )

  return lines.join('\n')
}
