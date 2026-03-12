export interface UserProfile {
  readonly id: string
  readonly age: number
  readonly coverageTier: 'employee_only' | 'employee_spouse' | 'employee_children' | 'family'

  readonly doctors: readonly Doctor[]
  readonly prescriptions: readonly Prescription[]
  readonly expectedUtilization: UtilizationExpectation

  readonly riskTolerance: 'low' | 'moderate' | 'high'
  readonly hsaPreference?: 'prefer' | 'neutral' | 'avoid'
}

export interface Doctor {
  readonly name: string
  readonly specialty: string
  readonly npi?: string
  readonly visitFrequency: number
  readonly typicalVisitType: 'primary_care' | 'specialist' | 'lab_work' | 'imaging'
}

export interface Prescription {
  readonly drugName: string
  readonly genericAvailable: boolean
  readonly currentMonthlyRetailCost?: number
  readonly daysSupply: 30 | 90
  readonly mailOrderEligible: boolean
  readonly tierOverride?: number
  readonly requiresPriorAuth?: boolean
}

export interface UtilizationExpectation {
  readonly annualPrimaryCareVisits: number
  readonly annualSpecialistVisits: number
  readonly annualUrgentCareVisits: number
  readonly annualERVisits: number
  readonly annualLabOrders: number
  readonly annualImagingOrders: number
  readonly plannedProcedures: readonly PlannedProcedure[]
}

export interface PlannedProcedure {
  readonly description: string
  readonly estimatedCost: number
  readonly inpatient: boolean
}
