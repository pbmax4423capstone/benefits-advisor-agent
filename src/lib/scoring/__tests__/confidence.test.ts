import { describe, it, expect } from 'vitest'
import { detectMissingFields } from '../confidence/field-completeness'
import { buildConfidenceReport } from '../confidence/confidence-scorer'
import { PLAN_A, PLAN_MINIMAL, ALEX_PROFILE } from './fixtures'

describe('detectMissingFields', () => {
  it('finds no missing high-impact fields on a complete plan', () => {
    const missing = detectMissingFields(PLAN_A)
    const highImpact = missing.filter((f) => f.impact === 'high')
    expect(highImpact).toHaveLength(0)
  })

  it('flags missing drugFormulary as high-impact', () => {
    const missing = detectMissingFields(PLAN_MINIMAL)
    const drugField = missing.find((f) => f.fieldPath === 'drugFormulary')
    expect(drugField).toBeDefined()
    expect(drugField?.impact).toBe('high')
  })

  it('flags missing networkProviders as high-impact', () => {
    const missing = detectMissingFields(PLAN_MINIMAL)
    const networkField = missing.find((f) => f.fieldPath === 'networkProviders')
    expect(networkField).toBeDefined()
    expect(networkField?.impact).toBe('high')
  })

  it('flags missing copays as high-impact', () => {
    const missing = detectMissingFields(PLAN_MINIMAL)
    const copayFields = missing.filter((f) => f.fieldPath.startsWith('copays.'))
    expect(copayFields.length).toBeGreaterThan(0)
    expect(copayFields.some((f) => f.impact === 'high')).toBe(true)
  })

  it('includes fallback description for each missing field', () => {
    const missing = detectMissingFields(PLAN_MINIMAL)
    for (const field of missing) {
      expect(field.fallbackUsed.length).toBeGreaterThan(0)
    }
  })
})

describe('buildConfidenceReport', () => {
  it('returns high confidence for a complete plan', () => {
    const missing = detectMissingFields(PLAN_A)
    const report = buildConfidenceReport(PLAN_A, missing, ALEX_PROFILE)
    expect(report.overallConfidence).toBeGreaterThanOrEqual(0.8)
  })

  it('returns low confidence for a plan with many missing fields', () => {
    const missing = detectMissingFields(PLAN_MINIMAL)
    const report = buildConfidenceReport(PLAN_MINIMAL, missing, ALEX_PROFILE)
    expect(report.overallConfidence).toBeLessThan(0.5)
  })

  it('includes a critical note for low-confidence plans', () => {
    const missing = detectMissingFields(PLAN_MINIMAL)
    const report = buildConfidenceReport(PLAN_MINIMAL, missing, ALEX_PROFILE)
    const criticalNote = report.confidenceNotes.find((n) => n.severity === 'critical')
    expect(criticalNote).toBeDefined()
  })

  it('includes an info note for high-confidence plans', () => {
    const missing = detectMissingFields(PLAN_A)
    const report = buildConfidenceReport(PLAN_A, missing, ALEX_PROFILE)
    const infoNote = report.confidenceNotes.find((n) => n.severity === 'info')
    expect(infoNote).toBeDefined()
  })

  it('multiplies in extraction confidence when provided', () => {
    const planWithLowExtraction = { ...PLAN_A, extractionConfidence: 0.5 }
    const missing = detectMissingFields(planWithLowExtraction)
    const report = buildConfidenceReport(planWithLowExtraction, missing, ALEX_PROFILE)
    expect(report.overallConfidence).toBeLessThan(0.8)
  })

  it('provides per-dimension confidence scores', () => {
    const missing = detectMissingFields(PLAN_A)
    const report = buildConfidenceReport(PLAN_A, missing, ALEX_PROFILE)
    expect(report.perDimension.length).toBe(4)
    for (const dim of report.perDimension) {
      expect(dim.confidence).toBeGreaterThanOrEqual(0)
      expect(dim.confidence).toBeLessThanOrEqual(1)
    }
  })
})
