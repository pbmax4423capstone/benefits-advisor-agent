import { describe, it, expect } from 'vitest'
import { calcNetworkCoverage } from '../calculators/network-coverage'
import { PLAN_A, PLAN_B, PLAN_MINIMAL, ALEX_PROFILE } from './fixtures'

describe('calcNetworkCoverage', () => {
  it('returns 1.0 coverage score when all doctors are in-network via NPI', () => {
    const result = calcNetworkCoverage(PLAN_A, ALEX_PROFILE.doctors)
    // Dr. Chen NPI matches exactly; Dr. Patel matched by name/specialty
    expect(result.coverageScore).toBe(1)
    expect(result.outOfNetworkDoctors).toHaveLength(0)
  })

  it('reduces coverage score when a doctor is out of network', () => {
    // Plan B: Dr. Patel (4 visits/year) is out-of-network; Dr. Chen (2 visits) is in-network
    const result = calcNetworkCoverage(PLAN_B, ALEX_PROFILE.doctors)
    // Total visits = 6; in-network visits = 2 (Dr. Chen)
    expect(result.coverageScore).toBeCloseTo(2 / 6, 5)
    expect(result.outOfNetworkDoctors).toContain('Dr. Patel')
    expect(result.inNetworkDoctors).toContain('Dr. Chen')
  })

  it('returns 1.0 and logs assumption when no provider directory exists', () => {
    const result = calcNetworkCoverage(PLAN_MINIMAL, ALEX_PROFILE.doctors)
    expect(result.coverageScore).toBe(1)
    expect(result.unknownDoctors).toHaveLength(ALEX_PROFILE.doctors.length)
    const assumption = result.assumptions.find((a) => a.description.includes('No provider directory'))
    expect(assumption?.impactIfWrong).toBe('high')
  })

  it('marks unmatched doctors as unknown and still adds assumption', () => {
    const unknownDoctor = [
      { name: 'Dr. Unknown', specialty: 'Neurology', visitFrequency: 3, typicalVisitType: 'specialist' as const },
    ]
    const result = calcNetworkCoverage(PLAN_A, unknownDoctor)
    expect(result.unknownDoctors).toContain('Dr. Unknown')
    expect(result.assumptions.length).toBeGreaterThan(0)
  })

  it('handles empty doctors array gracefully', () => {
    const result = calcNetworkCoverage(PLAN_A, [])
    expect(result.coverageScore).toBe(1)
    expect(result.inNetworkDoctors).toHaveLength(0)
  })
})
