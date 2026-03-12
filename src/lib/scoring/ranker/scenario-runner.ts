import { ExtractedPlan } from '../types/extracted-plan'
import { UserProfile } from '../types/user-profile'
import { CostScenario } from '../types/cost-scenario'
import {
  calcDrugCosts,
  calcAnnualCost,
  calcBestCaseScenario,
  calcWorstCaseScenario,
} from '../calculators'

export interface PlanScenarios {
  readonly bestCase: CostScenario
  readonly expected: CostScenario
  readonly worstCase: CostScenario
}

/**
 * Run all three cost scenarios for a single plan.
 * Drug costs are calculated once and shared across scenarios (drug costs
 * are assumed the same across scenarios since tier assignment is deterministic).
 */
export function runAllScenarios(
  plan: ExtractedPlan,
  profile: UserProfile,
): PlanScenarios {
  const drugCostEstimates = calcDrugCosts(plan, profile.prescriptions)

  const expected = calcAnnualCost(plan, profile, drugCostEstimates)
  const bestCase = calcBestCaseScenario(plan, profile, drugCostEstimates)
  const worstCase = calcWorstCaseScenario(plan, profile, drugCostEstimates)

  return { bestCase, expected, worstCase }
}
