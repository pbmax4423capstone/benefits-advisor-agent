import { ExtractedPlan } from '../types/extracted-plan'

export interface ValidationResult {
  readonly valid: boolean
  readonly errors: readonly string[]
  readonly warnings: readonly string[]
}

/**
 * Validate an ExtractedPlan for required fields and internal coherence.
 * Hard errors block scoring; warnings are surfaced in confidence notes.
 */
export function validatePlan(plan: ExtractedPlan): ValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  if (!plan.id) errors.push('Plan id is required')
  if (!plan.planName) errors.push('Plan name is required')
  if (!plan.carrier) errors.push('Carrier is required')
  if (!plan.planType) errors.push('Plan type is required')

  if (plan.premium.employeeOnly == null || plan.premium.employeeOnly < 0) {
    errors.push('Employee-only monthly premium must be a non-negative number')
  }

  if (plan.deductible.individual == null || plan.deductible.individual < 0) {
    errors.push('Individual deductible must be a non-negative number')
  }

  if (plan.outOfPocketMax.individual == null || plan.outOfPocketMax.individual < 0) {
    errors.push('Individual OOP max must be a non-negative number')
  }

  // Coherence: OOP max must be >= deductible (when deductible is included).
  if (
    plan.outOfPocketMax.includesDeductible &&
    plan.outOfPocketMax.individual < plan.deductible.individual
  ) {
    errors.push(
      `OOP max (${plan.outOfPocketMax.individual}) cannot be less than deductible (${plan.deductible.individual}) when deductible is included in OOP max`,
    )
  }

  // Coherence: coinsurance must be between 0 and 1.
  if (
    plan.coinsurance.inNetwork != null &&
    (plan.coinsurance.inNetwork < 0 || plan.coinsurance.inNetwork > 1)
  ) {
    errors.push('Coinsurance inNetwork must be between 0 and 1 (e.g., 0.20 for 20%)')
  }

  // Warnings for missing recommended fields.
  if (!plan.copays.specialist) warnings.push('Specialist copay not found — national average will be used')
  if (!plan.copays.primaryCare) warnings.push('Primary care copay not found — national average will be used')
  if (!plan.drugFormulary) warnings.push('Drug formulary not found — drug cost estimates will use national averages')
  if (!plan.networkProviders || plan.networkProviders.length === 0) {
    warnings.push('No provider directory found — doctor network status cannot be verified')
  }

  if (plan.planType === 'HDHP' && !plan.hsaEligible) {
    warnings.push('HDHP plan marked as not HSA-eligible — this may be a data extraction error')
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  }
}
