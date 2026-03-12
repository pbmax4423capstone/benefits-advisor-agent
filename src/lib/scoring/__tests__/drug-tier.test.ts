import { describe, it, expect } from 'vitest'
import { calcDrugCosts } from '../calculators/drug-tier'
import { PLAN_A, PLAN_B, PLAN_C, PLAN_MINIMAL, ALEX_PROFILE } from './fixtures'

describe('calcDrugCosts', () => {
  describe('Metformin (generic)', () => {
    it('assigns Tier 1 when genericAvailable is true', () => {
      const results = calcDrugCosts(PLAN_A, ALEX_PROFILE.prescriptions)
      const metformin = results.find((r) => r.drugName === 'Metformin')
      expect(metformin?.assignedTier).toBe(1)
    })

    it('uses Tier 1 copay for Metformin on Plan A', () => {
      const results = calcDrugCosts(PLAN_A, ALEX_PROFILE.prescriptions)
      const metformin = results.find((r) => r.drugName === 'Metformin')
      expect(metformin?.monthlyCost).toBe(10)
      expect(metformin?.annualCost).toBe(120)
    })

    it('applies mail order discount for 90-day supply on Plan B', () => {
      const results = calcDrugCosts(PLAN_B, ALEX_PROFILE.prescriptions)
      const metformin = results.find((r) => r.drugName === 'Metformin')
      // Tier 1 copay: $10 for 90-day = $10/3 = $3.33/month, with 10% discount = $3.00
      expect(metformin?.mailOrderUsed).toBe(true)
      expect(metformin?.monthlyCost).toBeCloseTo(3.0, 1)
    })
  })

  describe('Jardiance (branded, no generic)', () => {
    it('assigns specialty tier when retail cost exceeds threshold and specialty tier exists', () => {
      const results = calcDrugCosts(PLAN_A, ALEX_PROFILE.prescriptions)
      const jardiance = results.find((r) => r.drugName === 'Jardiance')
      expect(jardiance?.assignedTier).toBe(4) // highest tier in Plan A
    })

    it('assigns Tier 2 on Plan B which has no specialty tier', () => {
      const results = calcDrugCosts(PLAN_B, ALEX_PROFILE.prescriptions)
      const jardiance = results.find((r) => r.drugName === 'Jardiance')
      expect(jardiance?.assignedTier).toBe(2)
      expect(jardiance?.monthlyCost).toBe(45)
    })

    it('calculates annual cost as 12x monthly', () => {
      const results = calcDrugCosts(PLAN_B, ALEX_PROFILE.prescriptions)
      const jardiance = results.find((r) => r.drugName === 'Jardiance')
      expect(jardiance?.annualCost).toBe(540)
    })
  })

  describe('tierOverride', () => {
    it('uses tier override when provided', () => {
      const rxWithOverride = [
        { ...ALEX_PROFILE.prescriptions[0], tierOverride: 3 }, // Force Jardiance to Tier 3
      ]
      const results = calcDrugCosts(PLAN_A, rxWithOverride)
      expect(results[0].assignedTier).toBe(3)
      expect(results[0].monthlyCost).toBe(65)
    })
  })

  describe('missing formulary (PLAN_MINIMAL)', () => {
    it('assigns Tier 2 fallback and logs a high-impact assumption', () => {
      const results = calcDrugCosts(PLAN_MINIMAL, ALEX_PROFILE.prescriptions)
      const jardiance = results.find((r) => r.drugName === 'Jardiance')
      expect(jardiance?.assignedTier).toBe(2)
      const assumption = jardiance?.assumptions.find((a) =>
        a.description.includes('No formulary'),
      )
      expect(assumption).toBeDefined()
      expect(assumption?.impactIfWrong).toBe('high')
    })
  })
})
