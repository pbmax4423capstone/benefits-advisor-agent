import { MissingField, ConfidenceReport, DimensionConfidence, ConfidenceNote, ScoringDimension } from '../types/scored-plan'
import { CONFIDENCE_PENALTIES, DIMENSION_WEIGHTS, CONFIDENCE_THRESHOLDS } from '../constants'
import { UserProfile } from '../types/user-profile'
import { ExtractedPlan } from '../types/extracted-plan'

const SCORING_DIMENSIONS: ScoringDimension[] = [
  'annual_cost_expected',
  'network_coverage',
  'drug_tier_coverage',
  'catastrophic_risk',
]

export function buildConfidenceReport(
  plan: ExtractedPlan,
  missingFields: readonly MissingField[],
  profile: UserProfile,
): ConfidenceReport {
  const perDimension = SCORING_DIMENSIONS.map((dimension) =>
    calcDimensionConfidence(dimension, missingFields),
  )

  const weights = DIMENSION_WEIGHTS[profile.riskTolerance]
  const weightedSum = perDimension.reduce((sum, d) => {
    const w = weights[d.dimension] ?? 0.25
    return sum + d.confidence * w
  }, 0)

  // If plan has an extraction confidence score from Claude, multiply it in.
  const extractionMultiplier = plan.extractionConfidence ?? 1
  const rawConfidence = weightedSum * extractionMultiplier

  const overallConfidence = Math.max(0, Math.min(1, rawConfidence))
  const confidenceNotes = buildConfidenceNotes(overallConfidence, missingFields, plan)

  return {
    overallConfidence: Math.round(overallConfidence * 100) / 100,
    perDimension,
    missingFields,
    confidenceNotes,
  }
}

function calcDimensionConfidence(
  dimension: ScoringDimension,
  missingFields: readonly MissingField[],
): DimensionConfidence {
  const degradedBy: string[] = []
  let penaltySum = 0

  for (const field of missingFields) {
    const penaltyDef = CONFIDENCE_PENALTIES[field.fieldPath]
    if (penaltyDef && penaltyDef.dimension === dimension) {
      penaltySum += penaltyDef.penalty
      degradedBy.push(field.fieldPath)
    }
  }

  const confidence = Math.max(0, 1 - penaltySum)

  return {
    dimension,
    confidence: Math.round(confidence * 100) / 100,
    degradedBy,
  }
}

function buildConfidenceNotes(
  overallConfidence: number,
  missingFields: readonly MissingField[],
  plan: ExtractedPlan,
): ConfidenceNote[] {
  const notes: ConfidenceNote[] = []

  if (overallConfidence >= CONFIDENCE_THRESHOLDS.high) {
    notes.push({
      severity: 'info',
      message: 'All major plan fields are present. Cost estimates are reliable.',
    })
  } else if (overallConfidence >= CONFIDENCE_THRESHOLDS.moderate) {
    notes.push({
      severity: 'warning',
      message:
        'Some plan data is missing. Cost estimates use national averages as fallbacks. Verify key figures before enrolling.',
    })
  } else {
    notes.push({
      severity: 'critical',
      message:
        'Significant plan data is missing. Estimates are rough approximations only. Do not rely on rankings without verifying plan details.',
    })
  }

  const highImpactMissing = missingFields.filter((f) => f.impact === 'high')
  if (highImpactMissing.length > 0) {
    notes.push({
      severity: 'warning',
      message: `${highImpactMissing.length} high-impact field(s) missing: ${highImpactMissing.map((f) => f.fieldPath).join(', ')}.`,
    })
  }

  if (plan.extractionConfidence != null && plan.extractionConfidence < 0.7) {
    notes.push({
      severity: 'warning',
      message: `PDF extraction confidence is low (${Math.round(plan.extractionConfidence * 100)}%). Consider re-uploading a clearer version of the plan document.`,
    })
  }

  if (!plan.networkProviders || plan.networkProviders.length === 0) {
    notes.push({
      severity: 'warning',
      message: 'No provider directory found in plan document. Doctor network status cannot be verified.',
    })
  }

  return notes
}
