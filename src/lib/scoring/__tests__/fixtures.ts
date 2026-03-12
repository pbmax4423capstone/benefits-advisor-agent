/**
 * Test fixtures for the scoring engine.
 * Modeled after the Alex persona: 47-year-old HR manager, Type 2 diabetic,
 * sees cardiologist + endocrinologist, takes Jardiance + Metformin.
 */

import { ExtractedPlan } from '../types/extracted-plan'
import { UserProfile } from '../types/user-profile'

// ─── User Profile ────────────────────────────────────────────────────────────

export const ALEX_PROFILE: UserProfile = {
  id: 'alex-47',
  age: 47,
  coverageTier: 'employee_only',
  riskTolerance: 'moderate',
  doctors: [
    {
      name: 'Dr. Chen',
      specialty: 'Cardiology',
      npi: '1234567890',
      visitFrequency: 2,
      typicalVisitType: 'specialist',
    },
    {
      name: 'Dr. Patel',
      specialty: 'Endocrinology',
      visitFrequency: 4,
      typicalVisitType: 'specialist',
    },
  ],
  prescriptions: [
    {
      drugName: 'Jardiance',
      genericAvailable: false,
      currentMonthlyRetailCost: 560,
      daysSupply: 30,
      mailOrderEligible: false,
    },
    {
      drugName: 'Metformin',
      genericAvailable: true,
      currentMonthlyRetailCost: 12,
      daysSupply: 90,
      mailOrderEligible: true,
    },
  ],
  expectedUtilization: {
    annualPrimaryCareVisits: 2,
    annualSpecialistVisits: 6,
    annualUrgentCareVisits: 1,
    annualERVisits: 0,
    annualLabOrders: 4,
    annualImagingOrders: 0,
    plannedProcedures: [],
  },
}

// ─── Plan A: PPO with good formulary ─────────────────────────────────────────

export const PLAN_A: ExtractedPlan = {
  id: 'plan-a',
  planName: 'Plan A — PPO Select',
  carrier: 'Aetna',
  planType: 'PPO',
  year: 2025,
  premium: { employeeOnly: 320 },
  deductible: { individual: 1000, inNetwork: 1000, outOfNetwork: 2000 },
  outOfPocketMax: { individual: 4000, inNetwork: 4000, outOfNetwork: 8000, includesDeductible: true },
  copays: {
    primaryCare: 20,
    specialist: 40,
    urgentCare: 45,
    emergencyRoom: 300,
    labWork: 20,
    imaging: 80,
    preventiveCare: 0,
  },
  coinsurance: { inNetwork: 0.20, afterDeductible: true },
  drugFormulary: {
    tiers: [
      { tierNumber: 1, tierName: 'Generic', copay: 10 },
      { tierNumber: 2, tierName: 'Preferred Brand', copay: 35 },
      { tierNumber: 3, tierName: 'Non-Preferred Brand', copay: 65 },
      { tierNumber: 4, tierName: 'Specialty', coinsurance: 0.25 },
    ],
    mailOrderDiscount: 0,
    specialtyTierExists: true,
  },
  networkProviders: [
    { name: 'Dr. Sarah Chen', npi: '1234567890', specialty: 'Cardiology', inNetwork: true },
    { name: 'Dr. Raj Patel', specialty: 'Endocrinology', inNetwork: true },
  ],
  hsaEligible: false,
  extractionConfidence: 0.95,
}

// ─── Plan B: PPO, Jardiance at Tier 2 instead of specialty ───────────────────

export const PLAN_B: ExtractedPlan = {
  id: 'plan-b',
  planName: 'Plan B — PPO Plus',
  carrier: 'BCBS',
  planType: 'PPO',
  year: 2025,
  premium: { employeeOnly: 380 },
  deductible: { individual: 500, inNetwork: 500, outOfNetwork: 1500 },
  outOfPocketMax: { individual: 3500, inNetwork: 3500, outOfNetwork: 7000, includesDeductible: true },
  copays: {
    primaryCare: 25,
    specialist: 50,
    urgentCare: 50,
    emergencyRoom: 350,
    labWork: 25,
    imaging: 100,
    preventiveCare: 0,
  },
  coinsurance: { inNetwork: 0.20, afterDeductible: true },
  drugFormulary: {
    tiers: [
      { tierNumber: 1, tierName: 'Generic', copay: 10 },
      { tierNumber: 2, tierName: 'Preferred Brand', copay: 45 },  // Jardiance covered at Tier 2
      { tierNumber: 3, tierName: 'Non-Preferred Brand', copay: 75 },
    ],
    mailOrderDiscount: 0.10,
    specialtyTierExists: false,
  },
  networkProviders: [
    { name: 'Dr. Sarah Chen', npi: '1234567890', specialty: 'Cardiology', inNetwork: true },
    { name: 'Dr. Raj Patel', specialty: 'Endocrinology', inNetwork: false },
  ],
  hsaEligible: false,
  extractionConfidence: 0.92,
}

// ─── Plan C: HDHP, high deductible ───────────────────────────────────────────

export const PLAN_C: ExtractedPlan = {
  id: 'plan-c',
  planName: 'Plan C — HDHP',
  carrier: 'UHC',
  planType: 'HDHP',
  year: 2025,
  premium: { employeeOnly: 180 },
  deductible: { individual: 3000, inNetwork: 3000, outOfNetwork: 6000 },
  outOfPocketMax: { individual: 6000, inNetwork: 6000, outOfNetwork: 12000, includesDeductible: true },
  copays: {
    primaryCare: 0,
    specialist: 0,
    urgentCare: 0,
    emergencyRoom: 0,
    preventiveCare: 0,
  },
  coinsurance: { inNetwork: 0.20, afterDeductible: true },
  drugFormulary: {
    tiers: [
      { tierNumber: 1, tierName: 'Generic', copay: 15 },
      { tierNumber: 2, tierName: 'Preferred Brand', copay: 50 },
      { tierNumber: 3, tierName: 'Non-Preferred Brand', coinsurance: 0.30 },
    ],
    mailOrderDiscount: 0,
    specialtyTierExists: false,
  },
  hsaEligible: true,
  employerHsaContribution: 1000,
  extractionConfidence: 0.88,
}

// ─── Minimal plan (missing many optional fields) ──────────────────────────────

export const PLAN_MINIMAL: ExtractedPlan = {
  id: 'plan-minimal',
  planName: 'Plan Minimal — HMO Basic',
  carrier: 'Kaiser',
  planType: 'HMO',
  year: 2025,
  premium: { employeeOnly: 250 },
  deductible: { individual: 2000, inNetwork: 2000 },
  outOfPocketMax: { individual: 5000, inNetwork: 5000, includesDeductible: true },
  copays: {},
  coinsurance: { afterDeductible: true },
  hsaEligible: false,
  extractionConfidence: 0.55,
}
