export interface ExtractedPlan {
  readonly id: string
  readonly planName: string
  readonly carrier: string
  readonly planType: 'HMO' | 'PPO' | 'EPO' | 'HDHP' | 'POS'
  readonly year: number

  readonly premium: MonthlyPremium
  readonly deductible: DeductibleStructure
  readonly outOfPocketMax: OopMaxStructure
  readonly copays: CopaySchedule
  readonly coinsurance: CoinsuranceSchedule

  readonly drugFormulary?: DrugFormulary
  readonly networkProviders?: readonly NetworkProvider[]
  readonly hsaEligible: boolean
  readonly employerHsaContribution?: number

  readonly rawExtractionNotes?: readonly string[]
  readonly extractionConfidence?: number
}

export interface MonthlyPremium {
  readonly employeeOnly: number
  readonly employeePlusSpouse?: number
  readonly employeePlusChildren?: number
  readonly family?: number
}

export interface DeductibleStructure {
  readonly individual: number
  readonly family?: number
  readonly inNetwork: number
  readonly outOfNetwork?: number
  readonly drugDeductibleSeparate?: boolean
  readonly drugDeductible?: number
}

export interface OopMaxStructure {
  readonly individual: number
  readonly family?: number
  readonly inNetwork: number
  readonly outOfNetwork?: number
  readonly includesDeductible: boolean
}

export interface CopaySchedule {
  readonly primaryCare?: number
  readonly specialist?: number
  readonly urgentCare?: number
  readonly emergencyRoom?: number
  readonly labWork?: number
  readonly imaging?: number
  readonly preventiveCare?: number
  readonly telehealth?: number
}

export interface CoinsuranceSchedule {
  readonly inNetwork?: number
  readonly outOfNetwork?: number
  readonly afterDeductible: boolean
}

export interface DrugFormulary {
  readonly tiers: readonly DrugTier[]
  readonly mailOrderDiscount?: number
  readonly specialtyTierExists: boolean
}

export interface DrugTier {
  readonly tierNumber: number
  readonly tierName: string
  readonly copay?: number
  readonly coinsurance?: number
  readonly requiresPriorAuth?: boolean
}

export interface NetworkProvider {
  readonly npi?: string
  readonly name: string
  readonly specialty: string
  readonly inNetwork: boolean
}
