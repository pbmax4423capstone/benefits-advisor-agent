/**
 * profileAdapter — bridges UI UserProfile ↔ Scoring Engine UserProfile.
 *
 * Direction: UI UserProfile → ScoringUserProfile
 *
 * The scoring engine has a richer profile structure with utilization
 * expectations and risk tolerance derived from the UI's simpler fields.
 */

import type {
  UserProfile as ScoringUserProfile,
  Doctor as ScoringDoctor,
  Prescription as ScoringPrescription,
  UtilizationExpectation,
} from '../../../src/lib/scoring/types/user-profile.js'
import type { ExtractedPlan, NetworkProvider } from '../../../src/lib/scoring/types/extracted-plan.js'
import type { UserProfile as UIUserProfile, Doctor as UIDoctor, NetworkStatus } from '../../src/types/index.js'

// ── Known generic drugs (partial list for hackathon demo) ───────────────────
const KNOWN_GENERICS = new Set([
  'metformin', 'lisinopril', 'atorvastatin', 'simvastatin',
  'amlodipine', 'losartan', 'omeprazole', 'levothyroxine',
  'albuterol', 'gabapentin', 'sertraline', 'fluoxetine',
  'hydrochlorothiazide', 'furosemide', 'prednisone', 'azithromycin',
])

// ── Main adapter ─────────────────────────────────────────────────────────────

export function uiToScoringProfile(
  uiProfile: UIUserProfile,
  profileId: string = crypto.randomUUID()
): ScoringUserProfile {
  return {
    id: profileId,
    age: uiProfile.age,
    coverageTier: 'employee_only',
    riskTolerance: mapRiskTolerance(uiProfile.expectedMedicalUse),
    expectedUtilization: buildUtilization(uiProfile),
    doctors: uiProfile.doctors.map(mapDoctor),
    prescriptions: uiProfile.prescriptions.map(mapPrescription),
    hsaPreference: 'neutral',
  }
}

// ── Network status resolver ───────────────────────────────────────────────────
/**
 * After plans are extracted, resolve each doctor's network status by fuzzy-
 * matching the doctor name against each plan's networkProviders list.
 * Returns a Record<doctorId, Record<planId, NetworkStatus>>.
 */
export function resolveNetworkStatus(
  doctors: UIDoctor[],
  extractedPlans: ExtractedPlan[]
): Record<string, Record<string, NetworkStatus>> {
  const result: Record<string, Record<string, NetworkStatus>> = {}

  for (const doctor of doctors) {
    result[doctor.id] = {}
    for (const plan of extractedPlans) {
      const providers = plan.networkProviders ?? []
      const match = findProvider(doctor.name, doctor.specialty, providers)
      result[doctor.id][plan.id] = match === null ? 'unknown' : match ? 'in-network' : 'out-of-network'
    }
  }

  return result
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function mapRiskTolerance(use: UIUserProfile['expectedMedicalUse']): ScoringUserProfile['riskTolerance'] {
  const map: Record<string, ScoringUserProfile['riskTolerance']> = {
    low: 'high',       // low medical use → willing to take risk → high risk tolerance
    medium: 'moderate',
    high: 'low',       // high medical use → prefers predictability → low risk tolerance
  }
  return map[use] ?? 'moderate'
}

function mapDoctor(doc: UIDoctor): ScoringDoctor {
  return {
    name: doc.name,
    specialty: doc.specialty,
    visitFrequency: doc.visitsPerYear,
    typicalVisitType: detectVisitType(doc.specialty),
  }
}

function mapPrescription(rx: { name: string; dosage: string; refillsPerYear: number }): ScoringPrescription {
  const nameNormalized = rx.name.toLowerCase().trim()
  const isGeneric = KNOWN_GENERICS.has(nameNormalized)

  return {
    drugName: rx.name,
    genericAvailable: isGeneric,
    daysSupply: rx.refillsPerYear >= 12 ? 30 : 90,
    mailOrderEligible: true,
  }
}

function buildUtilization(profile: UIUserProfile): UtilizationExpectation {
  const useLevel = profile.expectedMedicalUse

  const baseVisitMultiplier = useLevel === 'low' ? 0.5 : useLevel === 'medium' ? 1.0 : 1.8

  // Specialist visits come from the profile's actual doctor list
  const totalSpecialistVisits = profile.doctors
    .filter((d) => detectVisitType(d.specialty) === 'specialist')
    .reduce((sum, d) => sum + d.visitsPerYear, 0)

  const primaryCareVisits = profile.doctors
    .filter((d) => detectVisitType(d.specialty) === 'primary_care')
    .reduce((sum, d) => sum + d.visitsPerYear, 0)

  // Anticipated event → planned procedures
  const plannedProcedures = (profile.anticipatedEvents ?? []).map((evt) => ({
    description: evt,
    estimatedCost: estimateEventCost(evt),
    inpatient: isInpatientEvent(evt),
  }))

  return {
    annualPrimaryCareVisits: primaryCareVisits || Math.round(1 * baseVisitMultiplier),
    annualSpecialistVisits: totalSpecialistVisits || Math.round(2 * baseVisitMultiplier),
    annualUrgentCareVisits: Math.round(0.5 * baseVisitMultiplier),
    annualERVisits: useLevel === 'high' ? 1 : 0,
    annualLabOrders: Math.round(2 * baseVisitMultiplier),
    annualImagingOrders: Math.round(0.5 * baseVisitMultiplier),
    plannedProcedures,
  }
}

function detectVisitType(specialty: string): ScoringDoctor['typicalVisitType'] {
  const lower = specialty.toLowerCase()
  if (lower.includes('primary') || lower.includes('family') || lower.includes('internal') || lower.includes('general')) {
    return 'primary_care'
  }
  if (lower.includes('lab') || lower.includes('pathology')) return 'lab_work'
  if (lower.includes('radiology') || lower.includes('imaging')) return 'imaging'
  return 'specialist'
}

function findProvider(
  doctorName: string,
  specialty: string,
  providers: readonly NetworkProvider[]
): boolean | null {
  if (!providers.length) return null

  const nameLower = doctorName.toLowerCase()
  const specialtyLower = specialty.toLowerCase()

  for (const p of providers) {
    const pNameLower = p.name.toLowerCase()
    // Match last name or full name
    const doctorLastName = nameLower.split(' ').pop() ?? ''
    if (
      pNameLower.includes(doctorLastName) ||
      nameLower.includes(p.name.split(' ').pop()?.toLowerCase() ?? '') ||
      (p.specialty?.toLowerCase().includes(specialtyLower.split(' ')[0]) ?? false)
    ) {
      return p.inNetwork
    }
  }

  return null
}

function estimateEventCost(event: string): number {
  const lower = event.toLowerCase()
  if (lower.includes('surgery')) return 25000
  if (lower.includes('pregnancy') || lower.includes('birth')) return 15000
  if (lower.includes('therapy')) return 3000
  if (lower.includes('cancer') || lower.includes('screening')) return 2000
  return 5000
}

function isInpatientEvent(event: string): boolean {
  const lower = event.toLowerCase()
  return lower.includes('surgery') || lower.includes('birth') || lower.includes('inpatient')
}
