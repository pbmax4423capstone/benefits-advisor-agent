import { describe, it, expect } from 'vitest'
import { calcAnnualCost, calcBestCaseScenario, calcWorstCaseScenario } from '../calculators/annual-cost'
import { calcDrugCosts } from '../calculators/drug-tier'
import { PLAN_A, PLAN_B, PLAN_C, PLAN_MINIMAL, ALEX_PROFILE } from './fixtures'

function getDrugEstimates(plan: typeof PLAN_A) {
  return calcDrugCosts(plan, ALEX_PROFILE.prescriptions)
}

describe('calcAnnualCost', () => {
  it('includes 12x monthly premium in total', () => {
    const drugs = getDrugEstimates(PLAN_A)
    const result = calcAnnualCost(PLAN_A, ALEX_PROFILE, drugs)
    expect(result.annualPremiumCost).toBe(320 * 12)
  })

  it('total cost is sum of components', () => {
    const drugs = getDrugEstimates(PLAN_A)
    const result = calcAnnualCost(PLAN_A, ALEX_PROFILE, drugs)
    const computed =
      result.annualPremiumCost +
      result.annualCopaySpend +
      result.annualCoinsuranceSpend +
      result.annualDrugCost -
      result.hsaBenefit
    // Allow small rounding difference
    expect(Math.abs(result.totalAnnualCost - computed)).toBeLessThanOrEqual(5)
  })

  it('HDHP plan includes HSA benefit as negative cost', () => {
    const drugs = getDrugEstimates(PLAN_C)
    const result = calcAnnualCost(PLAN_C, ALEX_PROFILE, drugs)
    expect(result.hsaBenefit).toBe(1000)
    expect(result.totalAnnualCost).toBeLessThan(
      result.annualPremiumCost + result.annualCopaySpend + result.annualCoinsuranceSpend + result.annualDrugCost,
    )
  })

  it('non-HDHP plan has zero HSA benefit', () => {
    const drugs = getDrugEstimates(PLAN_A)
    const result = calcAnnualCost(PLAN_A, ALEX_PROFILE, drugs)
    expect(result.hsaBenefit).toBe(0)
  })

  it('adds assumption when copay fields are missing', () => {
    const drugs = getDrugEstimates(PLAN_MINIMAL)
    const result = calcAnnualCost(PLAN_MINIMAL, ALEX_PROFILE, drugs)
    const hasCopayAssumption = result.assumptions.some(
      (a) => a.description.toLowerCase().includes('copay') && a.description.includes('national average'),
    )
    expect(hasCopayAssumption).toBe(true)
  })

  it('produces service line estimates for all utilization types', () => {
    const drugs = getDrugEstimates(PLAN_A)
    const result = calcAnnualCost(PLAN_A, ALEX_PROFILE, drugs)
    const serviceTypes = result.serviceLineEstimates.map((e) => e.serviceType)
    expect(serviceTypes).toContain('primary_care')
    expect(serviceTypes).toContain('specialist')
  })

  it('drug cost estimate is included in total', () => {
    const drugs = getDrugEstimates(PLAN_B)
    const result = calcAnnualCost(PLAN_B, ALEX_PROFILE, drugs)
    expect(result.annualDrugCost).toBeGreaterThan(0)
    expect(result.drugCostEstimates.length).toBe(2)
  })
})

describe('calcBestCaseScenario', () => {
  it('has lower or equal total cost than expected scenario', () => {
    const drugs = getDrugEstimates(PLAN_A)
    const best = calcBestCaseScenario(PLAN_A, ALEX_PROFILE, drugs)
    const expected = calcAnnualCost(PLAN_A, ALEX_PROFILE, drugs)
    expect(best.totalAnnualCost).toBeLessThanOrEqual(expected.totalAnnualCost)
  })

  it('has scenario type best_case', () => {
    const drugs = getDrugEstimates(PLAN_A)
    const best = calcBestCaseScenario(PLAN_A, ALEX_PROFILE, drugs)
    expect(best.scenarioType).toBe('best_case')
  })
})

describe('calcWorstCaseScenario', () => {
  it('has higher or equal total cost than expected scenario', () => {
    const drugs = getDrugEstimates(PLAN_A)
    const worst = calcWorstCaseScenario(PLAN_A, ALEX_PROFILE, drugs)
    const expected = calcAnnualCost(PLAN_A, ALEX_PROFILE, drugs)
    expect(worst.totalAnnualCost).toBeGreaterThanOrEqual(expected.totalAnnualCost)
  })

  it('worst case never exceeds OOP max + annual premium', () => {
    const drugs = getDrugEstimates(PLAN_A)
    const worst = calcWorstCaseScenario(PLAN_A, ALEX_PROFILE, drugs)
    const maxPossible = PLAN_A.outOfPocketMax.individual + PLAN_A.premium.employeeOnly * 12 + worst.annualDrugCost
    expect(worst.totalAnnualCost).toBeLessThanOrEqual(maxPossible + 1) // +1 for rounding
  })

  it('has scenario type worst_case', () => {
    const drugs = getDrugEstimates(PLAN_A)
    const worst = calcWorstCaseScenario(PLAN_A, ALEX_PROFILE, drugs)
    expect(worst.scenarioType).toBe('worst_case')
  })
})
