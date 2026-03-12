export type ScenarioType = 'best_case' | 'expected' | 'worst_case'

export interface CostScenario {
  readonly scenarioType: ScenarioType
  readonly annualPremiumCost: number
  readonly annualDeductibleSpend: number
  readonly annualCopaySpend: number
  readonly annualCoinsuranceSpend: number
  readonly annualDrugCost: number
  readonly hsaBenefit: number
  readonly totalAnnualCost: number

  readonly serviceLineEstimates: readonly ServiceLineEstimate[]
  readonly drugCostEstimates: readonly DrugCostEstimate[]
  readonly assumptions: readonly Assumption[]
}

export interface ServiceLineEstimate {
  readonly serviceType: string
  readonly quantity: number
  readonly unitCost: number
  readonly patientResponsibility: number
  readonly appliedToDeductible: boolean
}

export interface DrugCostEstimate {
  readonly drugName: string
  readonly assignedTier: number | null
  readonly monthlyCost: number
  readonly annualCost: number
  readonly mailOrderUsed: boolean
  readonly assumptions: readonly Assumption[]
}

export interface Assumption {
  readonly id: string
  readonly category: 'drug_cost' | 'network' | 'utilization' | 'plan_design' | 'general'
  readonly description: string
  readonly fallbackValue?: string
  readonly impactIfWrong: 'high' | 'medium' | 'low'
}
