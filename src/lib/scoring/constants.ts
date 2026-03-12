// National average fallback values used when plan fields are missing from PDF extraction.
// Sources: KFF 2023 Employer Health Benefits Survey, GoodRx national medians.

export const NATIONAL_AVERAGES = {
  copays: {
    primaryCare: 25,
    specialist: 50,
    urgentCare: 50,
    emergencyRoom: 350,
    labWork: 25,
    imaging: 100,
    preventiveCare: 0,
    telehealth: 15,
  },
  coinsurance: {
    inNetwork: 0.20,
    outOfNetwork: 0.40,
  },
  deductible: {
    outOfNetworkMultiplier: 2,
  },
  drugCopays: {
    tier1Generic: 10,
    tier2PreferredBrand: 35,
    tier3NonPreferredBrand: 65,
    tier4Specialty: 150,
  },
} as const

// Drug retail cost estimates for common medications (monthly, 30-day supply).
// Used when currentMonthlyRetailCost is not provided on the Prescription.
export const DRUG_RETAIL_ESTIMATES: Record<string, number> = {
  jardiance: 560,
  metformin: 12,
  lisinopril: 8,
  atorvastatin: 15,
  metoprolol: 12,
  amlodipine: 10,
  losartan: 14,
  omeprazole: 18,
  levothyroxine: 20,
  albuterol: 35,
}

// Specialty drug threshold: if retail cost exceeds this, assign specialty tier.
export const SPECIALTY_DRUG_THRESHOLD_MONTHLY = 600

// Scoring dimension weights by risk tolerance.
export const DIMENSION_WEIGHTS: Record<
  'low' | 'moderate' | 'high',
  Record<string, number>
> = {
  low: {
    annual_cost_expected: 0.25,
    network_coverage: 0.25,
    drug_tier_coverage: 0.25,
    catastrophic_risk: 0.25,
  },
  moderate: {
    annual_cost_expected: 0.40,
    network_coverage: 0.25,
    drug_tier_coverage: 0.25,
    catastrophic_risk: 0.10,
  },
  high: {
    annual_cost_expected: 0.45,
    network_coverage: 0.25,
    drug_tier_coverage: 0.25,
    catastrophic_risk: 0.05,
  },
}

// Per-field confidence penalty when a field is missing from extraction.
export const CONFIDENCE_PENALTIES: Record<string, { impact: 'high' | 'medium' | 'low'; penalty: number; dimension: string }> = {
  'copays.specialist': { impact: 'high', penalty: 0.30, dimension: 'annual_cost_expected' },
  'copays.primaryCare': { impact: 'high', penalty: 0.20, dimension: 'annual_cost_expected' },
  'drugFormulary': { impact: 'high', penalty: 0.30, dimension: 'drug_tier_coverage' },
  'networkProviders': { impact: 'high', penalty: 0.30, dimension: 'network_coverage' },
  'coinsurance.inNetwork': { impact: 'medium', penalty: 0.15, dimension: 'annual_cost_expected' },
  'copays.emergencyRoom': { impact: 'medium', penalty: 0.15, dimension: 'catastrophic_risk' },
  'deductible.outOfNetwork': { impact: 'medium', penalty: 0.15, dimension: 'catastrophic_risk' },
  'outOfPocketMax.family': { impact: 'medium', penalty: 0.15, dimension: 'catastrophic_risk' },
  'employerHsaContribution': { impact: 'low', penalty: 0.05, dimension: 'annual_cost_expected' },
}

export const CONFIDENCE_THRESHOLDS = {
  high: 0.80,
  moderate: 0.50,
} as const

// Worst-case scenario modifier: adds one unplanned ER visit + imaging + 75% OOP max consumption.
export const WORST_CASE_ADDITIONS = {
  extraERVisits: 1,
  extraImagingOrders: 1,
  oopMaxFraction: 0.75,
} as const
