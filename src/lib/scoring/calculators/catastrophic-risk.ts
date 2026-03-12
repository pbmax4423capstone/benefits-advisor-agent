import { ExtractedPlan } from '../types/extracted-plan'
import { UserProfile } from '../types/user-profile'
import { Assumption } from '../types/cost-scenario'

export interface CatastrophicRiskResult {
  readonly oopMaxExposure: number
  readonly worstCaseTotalCost: number
  readonly assumptions: readonly Assumption[]
}

let counter = 0
function makeId(): string {
  return `risk-assumption-${++counter}`
}

function getOopMax(plan: ExtractedPlan, coverageTier: UserProfile['coverageTier']): number {
  const oop = plan.outOfPocketMax
  switch (coverageTier) {
    case 'employee_only':
      return oop.individual
    case 'employee_spouse':
    case 'employee_children':
    case 'family':
      return oop.family ?? oop.individual * 2
  }
}

export function calcCatastrophicRisk(
  plan: ExtractedPlan,
  profile: UserProfile,
): CatastrophicRiskResult {
  const assumptions: Assumption[] = []
  const monthlyPremium = plan.premium[
    profile.coverageTier === 'employee_only'
      ? 'employeeOnly'
      : profile.coverageTier === 'employee_spouse'
        ? 'employeePlusSpouse'
        : profile.coverageTier === 'employee_children'
          ? 'employeePlusChildren'
          : 'family'
  ] ?? plan.premium.employeeOnly

  const annualPremium = monthlyPremium * 12
  const oopMax = getOopMax(plan, profile.coverageTier)
  const hsaBenefit =
    plan.hsaEligible && plan.planType === 'HDHP'
      ? plan.employerHsaContribution ?? 0
      : 0

  if (plan.outOfPocketMax.family == null && profile.coverageTier !== 'employee_only') {
    assumptions.push({
      id: makeId(),
      category: 'plan_design',
      description: 'Family OOP max missing. Used 2x individual OOP max as estimate.',
      fallbackValue: `$${oopMax}`,
      impactIfWrong: 'medium',
    })
  }

  const worstCaseTotalCost = annualPremium + oopMax - hsaBenefit

  return {
    oopMaxExposure: oopMax,
    worstCaseTotalCost: Math.round(worstCaseTotalCost),
    assumptions,
  }
}
