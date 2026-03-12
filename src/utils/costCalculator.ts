import type { Plan, UserProfile, PlanCostEstimate, CostBreakdownItem } from '../types';

/**
 * Deterministic cost estimator.
 * All AI extraction happens upstream — this function runs pure math.
 */
export function estimatePlanCost(plan: Plan, profile: UserProfile): PlanCostEstimate {
  const breakdown: CostBreakdownItem[] = [];

  // ─── Annual Premium ─────────────────────────────────────────────────────────
  const annualPremium = plan.monthlyPremium * 12;
  breakdown.push({
    category: 'premium',
    label: 'Annual Premium',
    amount: annualPremium,
    note: `$${plan.monthlyPremium}/month × 12`,
  });

  // ─── Drug Costs ──────────────────────────────────────────────────────────────
  let estimatedDrugCosts = 0;
  for (const rx of profile.prescriptions) {
    const tier = rx.tierByPlan[plan.id];
    let copay = 0;
    if (tier === 1) copay = plan.drugTiers.tier1.copayRetail;
    else if (tier === 2) copay = plan.drugTiers.tier2.copayRetail;
    else if (tier === 3) copay = plan.drugTiers.tier3.copayRetail;
    else if (tier === 4) copay = plan.drugTiers.tier4.copayRetail;

    // HDHP: before deductible, patient pays full drug cost
    let effectiveCopay = copay;
    if (plan.type === 'HDHP') {
      // Estimate full-price phase: first 3 months at full cost, rest at tier copay
      const fullPriceMonths = Math.min(3, rx.refillsPerYear);
      const fullPriceCost = fullPriceMonths * (rx.name === 'Jardiance' ? 800 : 30);
      const discountedMonths = rx.refillsPerYear - fullPriceMonths;
      const annualRxCost = fullPriceCost + discountedMonths * copay;
      estimatedDrugCosts += annualRxCost;
      breakdown.push({
        category: 'drugs',
        label: `${rx.name} (Tier ${tier} — HDHP)`,
        amount: annualRxCost,
        note: `${fullPriceMonths} mo full-price + ${discountedMonths} mo @ $${copay}/refill`,
      });
      continue;
    }

    const annualRxCost = effectiveCopay * rx.refillsPerYear;
    estimatedDrugCosts += annualRxCost;
    breakdown.push({
      category: 'drugs',
      label: `${rx.name} (Tier ${tier})`,
      amount: annualRxCost,
      note: `$${copay}/refill × ${rx.refillsPerYear}`,
    });
  }

  // ─── Provider Copays ─────────────────────────────────────────────────────────
  let estimatedCopays = 0;
  for (const doc of profile.doctors) {
    const status = doc.networkStatus[plan.id] ?? 'unknown';
    let visitCost = 0;
    let note = '';

    if (status === 'in-network') {
      visitCost = plan.copays.specialist * doc.visitsPerYear;
      note = `$${plan.copays.specialist} copay × ${doc.visitsPerYear} visits`;
    } else if (status === 'out-of-network') {
      if (plan.type === 'HMO') {
        // HMO: OON usually not covered except emergencies
        const estimatedBill = 400 * doc.visitsPerYear;
        visitCost = estimatedBill;
        note = `OON — ~$400/visit × ${doc.visitsPerYear} (not covered by HMO)`;
      } else {
        // PPO OON: 50% coinsurance after deductible
        const estimatedBill = 500 * doc.visitsPerYear;
        visitCost = estimatedBill * 0.5;
        note = `OON — 50% coinsurance on ~$500/visit × ${doc.visitsPerYear}`;
      }
    } else {
      // Unknown — assume in-network cost as conservative estimate
      visitCost = plan.copays.specialist * doc.visitsPerYear;
      note = `${plan.copays.specialist} copay × ${doc.visitsPerYear} visits (network status unknown)`;
    }

    if (plan.type === 'HDHP') {
      // HDHP: specialist visits count against deductible first
      const deductiblePortion = Math.min(visitCost, plan.deductible.individual);
      visitCost = deductiblePortion;
      note += ' (counts toward deductible)';
    }

    estimatedCopays += visitCost;
    breakdown.push({
      category: 'copays',
      label: `${doc.name} — ${doc.specialty}`,
      amount: visitCost,
      note,
    });
  }

  // ─── Deductible Exposure (non-drug, non-copay) ───────────────────────────────
  const usageMultiplier =
    profile.expectedMedicalUse === 'low' ? 0.15 :
    profile.expectedMedicalUse === 'medium' ? 0.4 :
    0.7;
  const estimatedDeductible = Math.min(
    plan.deductible.individual * usageMultiplier,
    plan.deductible.individual
  );
  breakdown.push({
    category: 'deductible',
    label: 'Estimated Deductible Exposure',
    amount: Math.round(estimatedDeductible),
    note: `${Math.round(usageMultiplier * 100)}% of $${plan.deductible.individual.toLocaleString()} deductible`,
  });

  const totalEstimatedCost = Math.round(
    annualPremium +
    estimatedDrugCosts +
    estimatedCopays +
    estimatedDeductible
  );

  return {
    planId: plan.id,
    planName: plan.name,
    annualPremium,
    estimatedDeductible: Math.round(estimatedDeductible),
    estimatedDrugCosts: Math.round(estimatedDrugCosts),
    estimatedCopays: Math.round(estimatedCopays),
    totalEstimatedCost,
    breakdown,
  };
}

export function rankPlans(
  plans: Plan[],
  profile: UserProfile
): { planId: string; cost: PlanCostEstimate }[] {
  return plans
    .map((plan) => ({ planId: plan.id, cost: estimatePlanCost(plan, profile) }))
    .sort((a, b) => a.cost.totalEstimatedCost - b.cost.totalEstimatedCost);
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}
