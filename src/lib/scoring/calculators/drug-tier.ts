import { ExtractedPlan } from '../types/extracted-plan'
import { Prescription } from '../types/user-profile'
import { DrugCostEstimate, Assumption } from '../types/cost-scenario'
import {
  DRUG_RETAIL_ESTIMATES,
  NATIONAL_AVERAGES,
  SPECIALTY_DRUG_THRESHOLD_MONTHLY,
} from '../constants'

let assumptionCounter = 0
function makeId(): string {
  return `drug-assumption-${++assumptionCounter}`
}

/**
 * Assign a tier number to a prescription against a plan's formulary.
 * Returns { tier, assumptions }.
 */
function assignTier(
  prescription: Prescription,
  plan: ExtractedPlan,
): { tier: number | null; assumptions: Assumption[] } {
  const assumptions: Assumption[] = []

  // Caller-supplied override takes priority.
  if (prescription.tierOverride != null) {
    return { tier: prescription.tierOverride, assumptions }
  }

  if (!plan.drugFormulary) {
    assumptions.push({
      id: makeId(),
      category: 'drug_cost',
      description: `${prescription.drugName}: No formulary data available. Assumed Tier 2 (preferred brand).`,
      fallbackValue: 'Tier 2',
      impactIfWrong: 'high',
    })
    return { tier: 2, assumptions }
  }

  // Generics → Tier 1.
  if (prescription.genericAvailable) {
    return { tier: 1, assumptions }
  }

  // Specialty check: if retail cost exceeds threshold and a specialty tier exists, assign it.
  const retailCost =
    prescription.currentMonthlyRetailCost ??
    DRUG_RETAIL_ESTIMATES[prescription.drugName.toLowerCase()]

  if (
    retailCost != null &&
    retailCost >= SPECIALTY_DRUG_THRESHOLD_MONTHLY &&
    plan.drugFormulary.specialtyTierExists
  ) {
    const specialtyTier = Math.max(
      ...plan.drugFormulary.tiers.map((t) => t.tierNumber),
    )
    return { tier: specialtyTier, assumptions }
  }

  // Default branded drug → Tier 2.
  assumptions.push({
    id: makeId(),
    category: 'drug_cost',
    description: `${prescription.drugName}: Branded drug without tier mapping. Assumed Tier 2 (preferred brand).`,
    fallbackValue: 'Tier 2',
    impactIfWrong: 'medium',
  })
  return { tier: 2, assumptions }
}

/**
 * Calculate monthly patient cost for a single drug on a given tier.
 */
function calcMonthlyCost(
  tier: number,
  plan: ExtractedPlan,
  prescription: Prescription,
  retailCost: number,
): { monthlyCost: number; assumptions: Assumption[] } {
  const assumptions: Assumption[] = []

  const tierDef = plan.drugFormulary?.tiers.find((t) => t.tierNumber === tier)

  if (tierDef?.copay != null) {
    const rawMonthly = prescription.daysSupply === 90 ? tierDef.copay / 3 : tierDef.copay
    const discount =
      prescription.mailOrderEligible && prescription.daysSupply === 90
        ? (plan.drugFormulary?.mailOrderDiscount ?? 0)
        : 0
    return { monthlyCost: rawMonthly * (1 - discount), assumptions }
  }

  if (tierDef?.coinsurance != null) {
    return { monthlyCost: retailCost * tierDef.coinsurance, assumptions }
  }

  // No tier definition found — use national average by tier number.
  const fallbackCopays = NATIONAL_AVERAGES.drugCopays
  const fallbackMap: Record<number, number> = {
    1: fallbackCopays.tier1Generic,
    2: fallbackCopays.tier2PreferredBrand,
    3: fallbackCopays.tier3NonPreferredBrand,
    4: fallbackCopays.tier4Specialty,
  }
  const fallback = fallbackMap[tier] ?? fallbackCopays.tier2PreferredBrand

  assumptions.push({
    id: makeId(),
    category: 'drug_cost',
    description: `${prescription.drugName} Tier ${tier}: No copay/coinsurance in formulary. Used national average $${fallback}.`,
    fallbackValue: `$${fallback}/month`,
    impactIfWrong: 'medium',
  })

  return { monthlyCost: fallback, assumptions }
}

export function calcDrugCosts(
  plan: ExtractedPlan,
  prescriptions: readonly Prescription[],
): DrugCostEstimate[] {
  return prescriptions.map((rx) => {
    const tierResult = assignTier(rx, plan)
    const tier = tierResult.tier

    const retailCost =
      rx.currentMonthlyRetailCost ??
      DRUG_RETAIL_ESTIMATES[rx.drugName.toLowerCase()] ??
      100 // last-resort fallback

    const costResult =
      tier != null
        ? calcMonthlyCost(tier, plan, rx, retailCost)
        : { monthlyCost: NATIONAL_AVERAGES.drugCopays.tier2PreferredBrand, assumptions: [] }

    const allAssumptions: Assumption[] = [
      ...tierResult.assumptions,
      ...costResult.assumptions,
    ]

    if (rx.currentMonthlyRetailCost == null && DRUG_RETAIL_ESTIMATES[rx.drugName.toLowerCase()] == null) {
      allAssumptions.push({
        id: makeId(),
        category: 'drug_cost',
        description: `${rx.drugName}: No retail cost data available. Used $100/month as fallback.`,
        fallbackValue: '$100/month',
        impactIfWrong: 'medium',
      })
    }

    return {
      drugName: rx.drugName,
      assignedTier: tier,
      monthlyCost: Math.round(costResult.monthlyCost * 100) / 100,
      annualCost: Math.round(costResult.monthlyCost * 12 * 100) / 100,
      mailOrderUsed: rx.mailOrderEligible && rx.daysSupply === 90,
      assumptions: allAssumptions,
    }
  })
}
