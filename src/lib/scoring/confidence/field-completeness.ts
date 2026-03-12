import { ExtractedPlan } from '../types/extracted-plan'
import { MissingField } from '../types/scored-plan'
import { CONFIDENCE_PENALTIES } from '../constants'

/**
 * Inspect an ExtractedPlan for missing optional fields that affect scoring.
 * Returns a list of MissingField entries, one per absent field.
 */
export function detectMissingFields(plan: ExtractedPlan): readonly MissingField[] {
  const missing: MissingField[] = []

  const check = (fieldPath: string, value: unknown) => {
    if (value == null) {
      const penalty = CONFIDENCE_PENALTIES[fieldPath]
      if (penalty) {
        missing.push({
          fieldPath,
          impact: penalty.impact,
          fallbackUsed: getFallbackDescription(fieldPath),
        })
      }
    }
  }

  check('copays.primaryCare', plan.copays.primaryCare)
  check('copays.specialist', plan.copays.specialist)
  check('copays.urgentCare', plan.copays.urgentCare)
  check('copays.emergencyRoom', plan.copays.emergencyRoom)
  check('copays.labWork', plan.copays.labWork)
  check('copays.imaging', plan.copays.imaging)
  check('coinsurance.inNetwork', plan.coinsurance.inNetwork)
  check('deductible.outOfNetwork', plan.deductible.outOfNetwork)
  check('outOfPocketMax.family', plan.outOfPocketMax.family)
  check('drugFormulary', plan.drugFormulary)
  check('networkProviders', plan.networkProviders)

  if (plan.hsaEligible && plan.planType === 'HDHP') {
    check('employerHsaContribution', plan.employerHsaContribution)
  }

  return missing
}

function getFallbackDescription(fieldPath: string): string {
  const map: Record<string, string> = {
    'copays.primaryCare': 'National average $25',
    'copays.specialist': 'National average $50',
    'copays.urgentCare': 'National average $50',
    'copays.emergencyRoom': 'National average $350',
    'copays.labWork': 'National average $25',
    'copays.imaging': 'National average $100',
    'coinsurance.inNetwork': 'National average 20%',
    'deductible.outOfNetwork': '2x in-network deductible',
    'outOfPocketMax.family': '2x individual OOP max',
    'drugFormulary': 'Tier 2 copay $35 for all branded drugs',
    'networkProviders': 'All providers assumed in-network',
    'employerHsaContribution': '$0 employer HSA contribution',
  }
  return map[fieldPath] ?? 'Unknown fallback'
}
