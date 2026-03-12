/**
 * api.ts — Frontend API client
 *
 * All calls go to /api/* which Vite proxies to the Express server on port 3001.
 * Each function has a typed response and throws on non-2xx with a readable message.
 *
 * DEMO MODE: If VITE_USE_MOCK=true (or API is unreachable), functions return
 * pre-seeded mock data so the demo works without an API key.
 */

import type {
  Plan,
  UserProfile,
  Recommendation,
} from '../types/index'
import { MOCK_PLANS, MOCK_PROFILE, MOCK_RECOMMENDATION } from '../data/mockPlans'

// ── Config ───────────────────────────────────────────────────────────────────

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'
const API_BASE = '/api'

// ── Shared fetch wrapper ──────────────────────────────────────────────────────

async function apiFetch<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  if (!res.ok) {
    let message = `API error ${res.status}`
    try {
      const body = await res.json()
      message = body.error ?? message
    } catch { /* ignore */ }
    throw new ApiError(message, res.status)
  }
  return res.json() as Promise<T>
}

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message)
    this.name = 'ApiError'
  }
}

// ── Health check ─────────────────────────────────────────────────────────────

export async function checkApiHealth(): Promise<{ ok: boolean; hasApiKey: boolean }> {
  try {
    const data = await apiFetch<{ status: string; hasApiKey: boolean }>(
      `${API_BASE}/health`,
      { method: 'GET' }
    )
    return { ok: data.status === 'ok', hasApiKey: data.hasApiKey }
  } catch {
    return { ok: false, hasApiKey: false }
  }
}

// ── Plan extraction ───────────────────────────────────────────────────────────

export interface ExtractResponse {
  plan: Plan
  extractedPlan: unknown      // Raw ExtractedPlan — stored for recommend call
  warnings: string[]
}

/**
 * Upload a PDF and extract structured plan data via Claude.
 * Falls back to the matching mock plan if API is unavailable.
 */
export async function extractPlanFromPDF(
  file: File,
  planIndex: number
): Promise<ExtractResponse> {
  if (USE_MOCK) {
    return simulateExtraction(MOCK_PLANS[planIndex] ?? MOCK_PLANS[0], file.name)
  }

  const formData = new FormData()
  formData.append('file', file)
  formData.append('planIndex', String(planIndex))

  try {
    return await apiFetch<ExtractResponse>(`${API_BASE}/extract`, {
      method: 'POST',
      body: formData,
    })
  } catch (err) {
    if (err instanceof ApiError && err.status >= 500) {
      console.warn('[api] Extraction API unavailable, using mock fallback')
      return simulateExtraction(MOCK_PLANS[planIndex] ?? MOCK_PLANS[0], file.name)
    }
    throw err
  }
}

async function simulateExtraction(mockPlan: Plan, fileName: string): Promise<ExtractResponse> {
  await delay(1200)
  return {
    plan: { ...mockPlan, fileName, uploaded: true, extracted: true },
    extractedPlan: null,
    warnings: ['Using pre-loaded demo data — AI extraction was not performed'],
  }
}

// ── Recommendation ────────────────────────────────────────────────────────────

export interface RecommendRequest {
  plans: Plan[]
  extractedPlans?: unknown[]
  profile: UserProfile
}

export interface RecommendResponse {
  recommendation: Recommendation
  updatedProfile: UserProfile
  chatContext: string
  warnings: string[]
}

/**
 * Run the scoring engine and return a ranked recommendation.
 */
export async function getRecommendation(
  payload: RecommendRequest
): Promise<RecommendResponse> {
  if (USE_MOCK) {
    await delay(1400)
    return {
      recommendation: MOCK_RECOMMENDATION,
      updatedProfile: MOCK_PROFILE,
      chatContext: buildMockChatContext(),
      warnings: [],
    }
  }

  try {
    return await apiFetch<RecommendResponse>(`${API_BASE}/recommend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch (err) {
    if (err instanceof ApiError && err.status >= 500) {
      console.warn('[api] Recommend API unavailable, using mock fallback')
      await delay(800)
      return {
        recommendation: MOCK_RECOMMENDATION,
        updatedProfile: payload.profile,
        chatContext: buildMockChatContext(),
        warnings: ['Using pre-loaded demo recommendation'],
      }
    }
    throw err
  }
}

// ── Chat ─────────────────────────────────────────────────────────────────────

export interface ChatRequest {
  message: string
  history: { role: 'user' | 'assistant'; content: string }[]
  planContext: string
  userSummary: string
  topPick: string
  topPickSavings: number
}

export async function sendChatMessage(payload: ChatRequest): Promise<string> {
  if (USE_MOCK) {
    return getMockChatResponse(payload.message)
  }

  try {
    const data = await apiFetch<{ reply: string }>(`${API_BASE}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    return data.reply
  } catch (err) {
    if (err instanceof ApiError && err.status >= 500) {
      console.warn('[api] Chat API unavailable, using mock response')
      return getMockChatResponse(payload.message)
    }
    throw err
  }
}

// ── Build user summary string ─────────────────────────────────────────────────

export function buildUserSummary(
  profile: UserProfile,
  recommendation: Recommendation
): string {
  const topPlanId = recommendation.rankedPlans[0]?.planId ?? ''
  const docLines = profile.doctors
    .map((d) => {
      const status = d.networkStatus[topPlanId] ?? 'unknown'
      return `- ${d.name} (${d.specialty}, ${d.visitsPerYear} visits/yr) — ${status} on recommended plan`
    })
    .join('\n')

  const rxLines = profile.prescriptions
    .map((rx) => {
      const tier = rx.tierByPlan[topPlanId]
      return `- ${rx.name} ${rx.dosage}: Tier ${tier ?? '?'} on recommended plan`
    })
    .join('\n')

  return [
    `Name: ${profile.name}, Age: ${profile.age}`,
    `Medical use: ${profile.expectedMedicalUse}`,
    `Doctors:\n${docLines || 'None listed'}`,
    `Prescriptions:\n${rxLines || 'None listed'}`,
  ].join('\n')
}

// ── Mock helpers ──────────────────────────────────────────────────────────────

function buildMockChatContext(): string {
  return MOCK_RECOMMENDATION.rankedPlans
    .map((rp) => {
      const plan = MOCK_PLANS.find((p) => p.id === rp.planId)!
      return `## ${rp.planName} (Rank #${rp.rank})
- Monthly Premium: $${plan.monthlyPremium}
- Deductible: $${plan.deductible.individual.toLocaleString()}
- OOP Max: $${plan.outOfPocketMax.individual.toLocaleString()}
- Estimated Annual Cost: $${rp.costEstimate.totalEstimatedCost.toLocaleString()}
- Key: ${rp.keyInsight}`
    })
    .join('\n\n')
}

const MOCK_CHAT_RESPONSES: [RegExp, string][] = [
  [
    /hospital/i,
    `**With a hospital stay, Plan B still wins.**\n\nUnder Plan B (PPO Select): $250 per-admission copay, then 20% coinsurance. Given your prior annual spending, you'd likely reach the $4,500 OOP max — capping your total hospital exposure.\n\nUnder Plan A (HDHP): 20% coinsurance after $3,000 deductible → max $5,500 OOP.\n\nPlan B remains the best choice even with a hospitalization. The Jardiance tier advantage and in-network specialist savings still outweigh the premium difference.\n\n*Always verify hospital network status with BlueCross before a planned procedure.*`,
  ],
  [
    /dr\.? chen|network|specialist/i,
    `**Dr. Chen is currently in-network on Plan B (PPO Select).**\n\nIf she were to leave the network, your specialist copay would shift from $45 to ~50% coinsurance on estimated $400/visit × 4 visits = ~$800/year increase.\n\nPlan B would then cost ~$6,946 vs Plan A at $7,986 — Plan B still wins by ~$1,040/year.\n\n*Call BlueCross member services to confirm Dr. Chen's current network status before enrolling.*`,
  ],
  [
    /surgery|procedure/i,
    `**Major surgery raises the stakes significantly.**\n\nFor a $25,000 surgery under Plan B: $250 admission copay + 20% coinsurance after deductible. You'd hit the $4,500 OOP max, capping your liability.\n\nUnder Plan C (Gold PPO+): 10% coinsurance, $3,500 OOP max — lower surgery exposure but $2,748/year more in premiums.\n\nIf surgery is near-certain, compare Plan B total ($5,016 premium + $4,500 OOP = $9,516) vs Plan C ($6,936 + $3,500 = $10,436). Plan B still wins.\n\n*Verify surgical center network status and get a pre-authorization before any planned procedure.*`,
  ],
]

function getMockChatResponse(message: string): string {
  for (const [pattern, response] of MOCK_CHAT_RESPONSES) {
    if (pattern.test(message)) return response
  }
  return `Based on your 3-plan analysis, **Plan B (BlueCross PPO Select)** remains the best choice.\n\nKey reasons:\n- Dr. Chen and Dr. Webb are in-network\n- Jardiance on Tier 2 vs Tier 3 (saves $780/year)\n- Estimated total: $6,146/year vs $7,986 for Plan A\n\nFor this specific scenario, I'd recommend verifying directly with BlueCross.\n\n*Confirm all details with your carrier before enrolling.*`
}

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}
