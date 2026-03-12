import { UserProfile } from '../types/user-profile'

export interface ProfileValidationResult {
  readonly valid: boolean
  readonly errors: readonly string[]
  readonly warnings: readonly string[]
}

export function validateProfile(profile: UserProfile): ProfileValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  if (!profile.id) errors.push('Profile id is required')
  if (profile.age == null || profile.age < 0 || profile.age > 130) {
    errors.push('Age must be between 0 and 130')
  }
  if (!profile.coverageTier) errors.push('Coverage tier is required')
  if (!profile.riskTolerance) errors.push('Risk tolerance is required')

  if (!profile.doctors || profile.doctors.length === 0) {
    warnings.push('No doctors provided — network scoring will not be meaningful')
  }

  for (const doctor of profile.doctors ?? []) {
    if (!doctor.name) errors.push('Each doctor must have a name')
    if (!doctor.specialty) errors.push(`Doctor "${doctor.name}" is missing specialty`)
    if (doctor.visitFrequency == null || doctor.visitFrequency < 0) {
      errors.push(`Doctor "${doctor.name}" visit frequency must be non-negative`)
    }
  }

  if (!profile.prescriptions || profile.prescriptions.length === 0) {
    warnings.push('No prescriptions provided — drug cost scoring will not be meaningful')
  }

  for (const rx of profile.prescriptions ?? []) {
    if (!rx.drugName) errors.push('Each prescription must have a drug name')
    if (rx.daysSupply !== 30 && rx.daysSupply !== 90) {
      errors.push(`Prescription "${rx.drugName}" days supply must be 30 or 90`)
    }
  }

  const utilization = profile.expectedUtilization
  if (!utilization) {
    errors.push('Expected utilization is required')
  } else {
    if (utilization.annualPrimaryCareVisits < 0) errors.push('annualPrimaryCareVisits must be non-negative')
    if (utilization.annualSpecialistVisits < 0) errors.push('annualSpecialistVisits must be non-negative')
    if (utilization.annualERVisits < 0) errors.push('annualERVisits must be non-negative')
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  }
}
