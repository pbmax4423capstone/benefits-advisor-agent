import { ExtractedPlan, CopaySchedule } from '../types/extracted-plan'
import { UserProfile, UtilizationExpectation } from '../types/user-profile'
import {
  CostScenario,
  ServiceLineEstimate,
  Assumption,
} from '../types/cost-scenario'
import { DrugCostEstimate } from '../types/cost-scenario'
import { NATIONAL_AVERAGES } from '../constants'

let counter = 0
function makeId(): string {
  return `cost-assumption-${++counter}`
}

function getPremium(plan: ExtractedPlan, coverageTier: UserProfile['coverageTier']): number {
  const p = plan.premium
  switch (coverageTier) {
    case 'employee_only': return p.employeeOnly
    case 'employee_spouse': return p.employeePlusSpouse ?? p.employeeOnly
    case 'employee_children': return p.employeePlusChildren ?? p.employeeOnly
    case 'family': return p.family ?? p.employeeOnly
  }
}

function getCopay(
  copays: CopaySchedule,
  type: keyof CopaySchedule,
  assumptions: Assumption[],
): number {
  const value = copays[type]
  if (value != null) return value

  const fallback = NATIONAL_AVERAGES.copays[type as keyof typeof NATIONAL_AVERAGES.copays] ?? 50
  assumptions.push({
    id: makeId(),
    category: 'plan_design',
    description: `${String(type)} copay missing. Used national average $${fallback}.`,
    fallbackValue: `$${fallback}`,
    impactIfWrong: type === 'specialist' || type === 'primaryCare' ? 'high' : 'medium',
  })
  return fallback
}

function getCoinsurance(plan: ExtractedPlan, assumptions: Assumption[]): number {
  const val = plan.coinsurance.inNetwork
  if (val != null) return val

  const fallback = NATIONAL_AVERAGES.coinsurance.inNetwork
  assumptions.push({
    id: makeId(),
    category: 'plan_design',
    description: `In-network coinsurance missing. Used national average ${fallback * 100}%.`,
    fallbackValue: `${fallback * 100}%`,
    impactIfWrong: 'medium',
  })
  return fallback
}

interface DeductibleAccumulator {
  spent: number
  limit: number
}

/**
 * Apply a service charge against the deductible accumulator.
 * Returns the patient responsibility for this charge.
 */
function applyDeductible(
  billedAmount: number,
  accumulator: DeductibleAccumulator,
  coinsurance: number,
  hasCopay: boolean,
  copayAmount: number,
): number {
  if (hasCopay) {
    // Copay plans: fixed copay applies; service may or may not count toward deductible.
    // Conservative assumption: copay applies without deductible interaction.
    return copayAmount
  }

  const remainingDeductible = accumulator.limit - accumulator.spent
  const appliedToDeductible = Math.min(billedAmount, remainingDeductible)
  accumulator.spent += appliedToDeductible
  const afterDeductible = billedAmount - appliedToDeductible
  return appliedToDeductible + afterDeductible * coinsurance
}

interface ServiceLineInput {
  serviceType: string
  quantity: number
  unitBilledCost: number
  hasCopay: boolean
  copayAmount: number
}

function buildServiceLines(
  utilization: UtilizationExpectation,
  plan: ExtractedPlan,
  assumptions: Assumption[],
): ServiceLineInput[] {
  const c = plan.copays
  return [
    {
      serviceType: 'primary_care',
      quantity: utilization.annualPrimaryCareVisits,
      unitBilledCost: 200,
      hasCopay: true,
      copayAmount: getCopay(c, 'primaryCare', assumptions),
    },
    {
      serviceType: 'specialist',
      quantity: utilization.annualSpecialistVisits,
      unitBilledCost: 350,
      hasCopay: true,
      copayAmount: getCopay(c, 'specialist', assumptions),
    },
    {
      serviceType: 'urgent_care',
      quantity: utilization.annualUrgentCareVisits,
      unitBilledCost: 300,
      hasCopay: true,
      copayAmount: getCopay(c, 'urgentCare', assumptions),
    },
    {
      serviceType: 'emergency_room',
      quantity: utilization.annualERVisits,
      unitBilledCost: 2500,
      hasCopay: plan.copays.emergencyRoom != null,
      copayAmount: getCopay(c, 'emergencyRoom', assumptions),
    },
    {
      serviceType: 'lab_work',
      quantity: utilization.annualLabOrders,
      unitBilledCost: 150,
      hasCopay: true,
      copayAmount: getCopay(c, 'labWork', assumptions),
    },
    {
      serviceType: 'imaging',
      quantity: utilization.annualImagingOrders,
      unitBilledCost: 600,
      hasCopay: plan.copays.imaging != null,
      copayAmount: getCopay(c, 'imaging', assumptions),
    },
    ...utilization.plannedProcedures.map((proc) => ({
      serviceType: `procedure_${proc.description.toLowerCase().replace(/\s+/g, '_')}`,
      quantity: 1,
      unitBilledCost: proc.estimatedCost,
      hasCopay: false,
      copayAmount: 0,
    })),
  ]
}

function runServiceLines(
  serviceLines: ServiceLineInput[],
  accumulator: DeductibleAccumulator,
  coinsurance: number,
  oopMax: number,
): { estimates: ServiceLineEstimate[]; totalPatientCost: number; copayTotal: number; coinsuranceTotal: number } {
  let totalPatient = 0
  let copayTotal = 0
  let coinsuranceTotal = 0
  const estimates: ServiceLineEstimate[] = []

  for (const line of serviceLines) {
    if (line.quantity === 0) continue

    let linePatientCost = 0
    for (let i = 0; i < line.quantity; i++) {
      const charge = applyDeductible(
        line.unitBilledCost,
        accumulator,
        coinsurance,
        line.hasCopay,
        line.copayAmount,
      )
      linePatientCost += charge
      if (line.hasCopay) copayTotal += charge
      else coinsuranceTotal += Math.max(0, charge - (line.unitBilledCost < accumulator.limit ? line.unitBilledCost : 0))
    }

    // Clamp to OOP max (tracked globally).
    totalPatient += linePatientCost

    estimates.push({
      serviceType: line.serviceType,
      quantity: line.quantity,
      unitCost: line.hasCopay ? line.copayAmount : line.unitBilledCost,
      patientResponsibility: Math.round(linePatientCost * 100) / 100,
      appliedToDeductible: !line.hasCopay,
    })
  }

  return { estimates, totalPatientCost: totalPatient, copayTotal, coinsuranceTotal }
}

export function calcAnnualCost(
  plan: ExtractedPlan,
  profile: UserProfile,
  drugCostEstimates: readonly DrugCostEstimate[],
  utilizationOverride?: Partial<UtilizationExpectation>,
): CostScenario {
  const assumptions: Assumption[] = []
  const utilization: UtilizationExpectation = {
    ...profile.expectedUtilization,
    ...utilizationOverride,
  }

  assumptions.push({
    id: makeId(),
    category: 'utilization',
    description: 'Utilization based on user-provided estimates. Actual usage may differ.',
    impactIfWrong: 'high',
  })
  assumptions.push({
    id: makeId(),
    category: 'general',
    description: 'Preventive care visits assumed $0 cost per ACA mandate.',
    impactIfWrong: 'low',
  })

  const premium = getPremium(plan, profile.coverageTier)
  const annualPremium = premium * 12
  const coinsurance = getCoinsurance(plan, assumptions)
  const deductibleLimit = plan.deductible.individual
  const oopMax = plan.outOfPocketMax.individual

  const accumulator: DeductibleAccumulator = { spent: 0, limit: deductibleLimit }
  const serviceLines = buildServiceLines(utilization, plan, assumptions)
  const { estimates, totalPatientCost, copayTotal } = runServiceLines(
    serviceLines,
    accumulator,
    coinsurance,
    oopMax,
  )

  const servicePatientCost = Math.min(totalPatientCost, oopMax)
  const deductibleSpend = Math.min(accumulator.spent, deductibleLimit)
  const annualDrugCost = drugCostEstimates.reduce((sum, d) => sum + d.annualCost, 0)

  // HSA benefit: only for HDHP plans.
  const hsaBenefit =
    plan.hsaEligible && plan.planType === 'HDHP'
      ? plan.employerHsaContribution ?? 0
      : 0

  if (plan.hsaEligible && plan.employerHsaContribution == null) {
    assumptions.push({
      id: makeId(),
      category: 'plan_design',
      description: 'HDHP plan is HSA-eligible but employer HSA contribution not found. Assumed $0.',
      fallbackValue: '$0',
      impactIfWrong: 'medium',
    })
  }

  const total = annualPremium + servicePatientCost + annualDrugCost - hsaBenefit

  return {
    scenarioType: 'expected',
    annualPremiumCost: Math.round(annualPremium),
    annualDeductibleSpend: Math.round(deductibleSpend),
    annualCopaySpend: Math.round(copayTotal),
    annualCoinsuranceSpend: Math.round(Math.max(0, servicePatientCost - copayTotal - deductibleSpend)),
    annualDrugCost: Math.round(annualDrugCost),
    hsaBenefit: Math.round(hsaBenefit),
    totalAnnualCost: Math.round(total),
    serviceLineEstimates: estimates,
    drugCostEstimates: [...drugCostEstimates],
    assumptions,
  }
}

export function calcBestCaseScenario(
  plan: ExtractedPlan,
  profile: UserProfile,
  drugCostEstimates: readonly DrugCostEstimate[],
): CostScenario {
  const bestUtilization: Partial<UtilizationExpectation> = {
    annualERVisits: 0,
    annualImagingOrders: 0,
    plannedProcedures: [],
  }
  const base = calcAnnualCost(plan, profile, drugCostEstimates, bestUtilization)
  return { ...base, scenarioType: 'best_case' }
}

export function calcWorstCaseScenario(
  plan: ExtractedPlan,
  profile: UserProfile,
  drugCostEstimates: readonly DrugCostEstimate[],
): CostScenario {
  const worstUtilization: Partial<UtilizationExpectation> = {
    annualERVisits: profile.expectedUtilization.annualERVisits + 1,
    annualImagingOrders: profile.expectedUtilization.annualImagingOrders + 1,
  }
  const base = calcAnnualCost(plan, profile, drugCostEstimates, worstUtilization)

  // Worst case: cost cannot exceed OOP max + annual premium - HSA.
  const oopMax = plan.outOfPocketMax.individual
  const premium = getPremium(plan, profile.coverageTier) * 12
  const hsaBenefit = base.hsaBenefit
  const worstTotal = premium + oopMax + base.annualDrugCost - hsaBenefit

  return {
    ...base,
    scenarioType: 'worst_case',
    totalAnnualCost: Math.round(Math.max(base.totalAnnualCost, worstTotal)),
  }
}
