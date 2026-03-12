import { ExtractedPlan, NetworkProvider } from '../types/extracted-plan'
import { Doctor } from '../types/user-profile'
import { Assumption } from '../types/cost-scenario'

export interface NetworkCoverageResult {
  readonly coverageScore: number           // 0-1, visit-weighted fraction in-network
  readonly inNetworkDoctors: readonly string[]
  readonly outOfNetworkDoctors: readonly string[]
  readonly unknownDoctors: readonly string[]
  readonly assumptions: readonly Assumption[]
}

let counter = 0
function makeId(): string {
  return `network-assumption-${++counter}`
}

/**
 * Fuzzy name match: strips titles/punctuation and checks if one name contains
 * the other. Used when NPI matching is unavailable.
 */
function namesMatch(a: string, b: string): boolean {
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replace(/\b(dr|md|do|phd|np|pa|rn)\b\.?/g, '')
      .replace(/[^a-z\s]/g, '')
      .trim()
  const an = normalize(a)
  const bn = normalize(b)
  return an.includes(bn) || bn.includes(an)
}

function findProviderMatch(
  doctor: Doctor,
  providers: readonly NetworkProvider[],
): NetworkProvider | undefined {
  // Exact NPI match.
  if (doctor.npi) {
    const match = providers.find((p) => p.npi === doctor.npi)
    if (match) return match
  }

  // Fuzzy name + specialty match.
  return providers.find(
    (p) =>
      namesMatch(p.name, doctor.name) &&
      p.specialty.toLowerCase().includes(doctor.specialty.toLowerCase().split(' ')[0]),
  )
}

export function calcNetworkCoverage(
  plan: ExtractedPlan,
  doctors: readonly Doctor[],
): NetworkCoverageResult {
  const assumptions: Assumption[] = []

  if (!plan.networkProviders || plan.networkProviders.length === 0) {
    assumptions.push({
      id: makeId(),
      category: 'network',
      description:
        'No provider directory included in plan data. All doctors assumed in-network. Verify before enrolling.',
      fallbackValue: 'All in-network',
      impactIfWrong: 'high',
    })

    return {
      coverageScore: 1,
      inNetworkDoctors: [],
      outOfNetworkDoctors: [],
      unknownDoctors: doctors.map((d) => d.name),
      assumptions,
    }
  }

  let totalVisits = 0
  let inNetworkVisits = 0
  const inNetworkDoctors: string[] = []
  const outOfNetworkDoctors: string[] = []
  const unknownDoctors: string[] = []

  for (const doctor of doctors) {
    totalVisits += doctor.visitFrequency
    const match = findProviderMatch(doctor, plan.networkProviders)

    if (!match) {
      unknownDoctors.push(doctor.name)
      assumptions.push({
        id: makeId(),
        category: 'network',
        description: `${doctor.name} (${doctor.specialty}) could not be matched in provider directory. Assumed in-network.`,
        fallbackValue: 'In-network',
        impactIfWrong: 'high',
      })
      // Conservative: count as in-network but flag it.
      inNetworkVisits += doctor.visitFrequency
    } else if (match.inNetwork) {
      inNetworkDoctors.push(doctor.name)
      inNetworkVisits += doctor.visitFrequency
    } else {
      outOfNetworkDoctors.push(doctor.name)
    }
  }

  const coverageScore = totalVisits > 0 ? inNetworkVisits / totalVisits : 1

  return {
    coverageScore,
    inNetworkDoctors,
    outOfNetworkDoctors,
    unknownDoctors,
    assumptions,
  }
}
