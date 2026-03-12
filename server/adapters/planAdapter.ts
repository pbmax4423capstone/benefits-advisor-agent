/**
 * planAdapter — bridges ExtractedPlan (scoring engine) ↔ UI Plan type.
 *
 * Direction: ExtractedPlan → Plan (for UI rendering)
 */

import type { ExtractedPlan, DrugFormulary } from '../../../src/lib/scoring/types/extracted-plan.js'
import type { Plan } from '../../src/types/index.js'

const PLAN_COLORS = ['amber', 'indigo', 'teal', 'purple', 'blue'] as const

/**
 * Convert an ExtractedPlan (from Claude) into the UI Plan shape.
 *
 * @param extracted  - Scored engine type from extraction
 * @param index      - Upload order (0-based) — determines display color
 * @param fileName   - Original PDF filename
 */
export function extractedToUIPlan(
  extracted: ExtractedPlan,
  index: number,
  fileName: string
): Plan {
  const color = PLAN_COLORS[index % PLAN_COLORS.length]

  return {
    id: extracted.id,
    name: extracted.planName,
    shortName: buildShortName(extracted.planName),
    type: extracted.planType as Plan['type'],
    carrier: extracted.carrier,
    fileName,
    monthlyPremium: extracted.premium.employeeOnly,
    deductible: {
      individual: extracted.deductible.individual,
      family: extracted.deductible.family ?? extracted.deductible.individual * 2,
    },
    outOfPocketMax: {
      individual: extracted.outOfPocketMax.individual,
      family: extracted.outOfPocketMax.family ?? extracted.outOfPocketMax.individual * 2,
    },
    coinsurance: extracted.coinsurance.inNetwork ?? 0.2,
    copays: {
      primaryCare: extracted.copays.primaryCare ?? 0,
      specialist: extracted.copays.specialist ?? 0,
      urgentCare: extracted.copays.urgentCare ?? 0,
      emergencyRoom: extracted.copays.emergencyRoom ?? 0,
      preventive: extracted.copays.preventiveCare ?? 0,
    },
    hospitalStay: {
      perAdmission: 0,               // Not always on SBC — will remain 0
      coinsurance: extracted.coinsurance.inNetwork ?? 0.2,
    },
    drugTiers: mapDrugTiers(extracted.drugFormulary),
    network: buildNetworkDescription(extracted),
    color,
    extractionConfidence: extracted.extractionConfidence ?? 0.85,
    uploaded: true,
    extracted: true,
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function buildShortName(fullName: string): string {
  // "BlueCross PPO Select 2024" → "PPO Select"
  const stripped = fullName
    .replace(/\b\d{4}\b/g, '')               // remove year
    .replace(/\b(plan|health|insurance)\b/gi, '')
    .trim()

  const words = stripped.split(/\s+/).filter(Boolean)
  return words.slice(0, 3).join(' ') || fullName
}

function buildNetworkDescription(plan: ExtractedPlan): string {
  const typeMap: Record<string, string> = {
    HMO: 'HMO Restricted Network',
    PPO: 'PPO Broad Network',
    EPO: 'EPO Preferred Network',
    HDHP: 'HDHP — HSA Eligible',
    POS: 'POS Point-of-Service',
  }
  return `${plan.carrier} ${typeMap[plan.planType] ?? plan.planType}`
}

function mapDrugTiers(formulary?: DrugFormulary): Plan['drugTiers'] {
  if (!formulary?.tiers?.length) {
    // Reasonable defaults when formulary is not on the SBC
    return {
      tier1: { copayRetail: 15, label: 'Generic' },
      tier2: { copayRetail: 45, label: 'Preferred Brand' },
      tier3: { copayRetail: 110, label: 'Non-Preferred Brand' },
      tier4: { copayRetail: 200, label: 'Specialty' },
    }
  }

  const tiers = [...formulary.tiers].sort((a, b) => a.tierNumber - b.tierNumber)

  function tierAt(n: number) {
    const t = tiers.find((x) => x.tierNumber === n) ?? tiers[n - 1]
    return {
      copayRetail: t?.copay ?? 0,
      label: t?.tierName ?? `Tier ${n}`,
    }
  }

  return {
    tier1: tierAt(1),
    tier2: tierAt(2),
    tier3: tierAt(3),
    tier4: tierAt(4),
  }
}

// ── Reverse adapter (UI Plan → ExtractedPlan) ────────────────────────────────
// Used when mock plans need to be sent to the scoring engine.

export function uiPlanToExtracted(plan: Plan): ExtractedPlan {
  return {
    id: plan.id,
    planName: plan.name,
    carrier: plan.carrier,
    planType: plan.type,
    year: new Date().getFullYear(),
    premium: { employeeOnly: plan.monthlyPremium },
    deductible: {
      individual: plan.deductible.individual,
      family: plan.deductible.family,
      inNetwork: plan.deductible.individual,
    },
    outOfPocketMax: {
      individual: plan.outOfPocketMax.individual,
      family: plan.outOfPocketMax.family,
      inNetwork: plan.outOfPocketMax.individual,
      includesDeductible: true,
    },
    copays: {
      primaryCare: plan.copays.primaryCare,
      specialist: plan.copays.specialist,
      urgentCare: plan.copays.urgentCare,
      emergencyRoom: plan.copays.emergencyRoom,
      preventiveCare: plan.copays.preventive,
    },
    coinsurance: {
      inNetwork: plan.coinsurance,
      afterDeductible: true,
    },
    drugFormulary: {
      specialtyTierExists: true,
      tiers: [
        { tierNumber: 1, tierName: plan.drugTiers.tier1.label, copay: plan.drugTiers.tier1.copayRetail },
        { tierNumber: 2, tierName: plan.drugTiers.tier2.label, copay: plan.drugTiers.tier2.copayRetail },
        { tierNumber: 3, tierName: plan.drugTiers.tier3.label, copay: plan.drugTiers.tier3.copayRetail },
        { tierNumber: 4, tierName: plan.drugTiers.tier4.label, copay: plan.drugTiers.tier4.copayRetail },
      ],
    },
    hsaEligible: plan.type === 'HDHP',
    extractionConfidence: plan.extractionConfidence,
  }
}
