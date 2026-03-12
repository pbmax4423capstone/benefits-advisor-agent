/**
 * Claude API wrapper for two operations:
 *   1. Structured extraction — PDF text → ExtractedPlan (tool_use)
 *   2. Chat — contextual Q&A about benefits (messages API)
 */

import Anthropic from '@anthropic-ai/sdk'
import type { ExtractedPlan } from '../../../src/lib/scoring/types/extracted-plan.js'

let _client: Anthropic | null = null

function getClient(): Anthropic {
  if (!_client) {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error('ANTHROPIC_API_KEY is not set')
    }
    _client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  }
  return _client
}

// ── Extraction tool schema ───────────────────────────────────────────────────
const EXTRACT_TOOL: Anthropic.Tool = {
  name: 'extract_health_plan',
  description:
    'Extract all structured fields from a health insurance Summary of Benefits and Coverage (SBC) document. Use exact values as printed. For monetary amounts, use in-network values. Express coinsurance as a decimal (20% = 0.20).',
  input_schema: {
    type: 'object',
    required: [
      'planName', 'carrier', 'planType', 'year',
      'premium', 'deductible', 'outOfPocketMax',
      'copays', 'coinsurance', 'hsaEligible',
    ],
    properties: {
      planName: { type: 'string', description: 'Full plan name as printed on the SBC' },
      carrier: { type: 'string', description: 'Insurance carrier name' },
      planType: {
        type: 'string',
        enum: ['HMO', 'PPO', 'EPO', 'HDHP', 'POS'],
        description: 'Network type',
      },
      year: { type: 'integer', description: 'Coverage year (e.g. 2024)' },
      premium: {
        type: 'object',
        required: ['employeeOnly'],
        properties: {
          employeeOnly: { type: 'number', description: 'Monthly employee-only premium' },
          employeePlusSpouse: { type: 'number' },
          employeePlusChildren: { type: 'number' },
          family: { type: 'number' },
        },
      },
      deductible: {
        type: 'object',
        required: ['individual', 'inNetwork'],
        properties: {
          individual: { type: 'number' },
          family: { type: 'number' },
          inNetwork: { type: 'number' },
          outOfNetwork: { type: 'number' },
          drugDeductibleSeparate: { type: 'boolean' },
          drugDeductible: { type: 'number' },
        },
      },
      outOfPocketMax: {
        type: 'object',
        required: ['individual', 'inNetwork', 'includesDeductible'],
        properties: {
          individual: { type: 'number' },
          family: { type: 'number' },
          inNetwork: { type: 'number' },
          outOfNetwork: { type: 'number' },
          includesDeductible: { type: 'boolean' },
        },
      },
      copays: {
        type: 'object',
        properties: {
          primaryCare: { type: 'number', description: 'Primary care visit copay' },
          specialist: { type: 'number', description: 'Specialist visit copay' },
          urgentCare: { type: 'number' },
          emergencyRoom: { type: 'number' },
          labWork: { type: 'number' },
          imaging: { type: 'number' },
          preventiveCare: { type: 'number', description: '0 if covered at no cost' },
          telehealth: { type: 'number' },
        },
      },
      coinsurance: {
        type: 'object',
        required: ['afterDeductible'],
        properties: {
          inNetwork: {
            type: 'number',
            description: 'Patient coinsurance as decimal, e.g. 0.20 for 20%',
          },
          outOfNetwork: { type: 'number' },
          afterDeductible: {
            type: 'boolean',
            description: 'True if coinsurance only applies after deductible is met',
          },
        },
      },
      drugFormulary: {
        type: 'object',
        properties: {
          specialtyTierExists: { type: 'boolean' },
          mailOrderDiscount: { type: 'number', description: 'Multiplier savings, e.g. 0.25 for 25% off' },
          tiers: {
            type: 'array',
            description: 'Drug formulary tiers in order',
            items: {
              type: 'object',
              required: ['tierNumber', 'tierName'],
              properties: {
                tierNumber: { type: 'integer' },
                tierName: { type: 'string', description: 'e.g. Generic, Preferred Brand, Non-Preferred Brand' },
                copay: { type: 'number', description: 'Monthly retail copay' },
                coinsurance: { type: 'number' },
                requiresPriorAuth: { type: 'boolean' },
              },
            },
          },
        },
      },
      hsaEligible: { type: 'boolean', description: 'True only for HDHP plans' },
      employerHsaContribution: { type: 'number', description: 'Annual employer HSA contribution if stated' },
      rawExtractionNotes: {
        type: 'array',
        items: { type: 'string' },
        description: 'Ambiguities, footnotes, or anything unclear in the document',
      },
    },
  },
}

// ── PDF → ExtractedPlan ──────────────────────────────────────────────────────

export async function extractPlanFromText(
  pdfText: string,
  planId: string,
  fileName: string
): Promise<ExtractedPlan & { _extractionConfidence: number }> {
  const client = getClient()

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 4096,
    tools: [EXTRACT_TOOL],
    tool_choice: { type: 'tool', name: 'extract_health_plan' },
    system:
      'You are a health insurance document analyst. Extract plan data precisely from Summary of Benefits and Coverage (SBC) documents. For any field not explicitly stated in the document, omit it rather than guessing. Add a note in rawExtractionNotes for any ambiguities.',
    messages: [
      {
        role: 'user',
        content: `Extract all health plan fields from this SBC document:\n\n<document filename="${fileName}">\n${pdfText.slice(0, 80000)}\n</document>`,
      },
    ],
  })

  const toolBlock = response.content.find((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use')
  if (!toolBlock) {
    throw new Error('Claude did not return structured extraction output')
  }

  const extracted = toolBlock.input as Record<string, unknown>

  // Merge in system fields
  const plan: ExtractedPlan & { _extractionConfidence: number } = {
    id: planId,
    planName: String(extracted.planName),
    carrier: String(extracted.carrier),
    planType: extracted.planType as ExtractedPlan['planType'],
    year: Number(extracted.year ?? new Date().getFullYear()),
    premium: extracted.premium as ExtractedPlan['premium'],
    deductible: extracted.deductible as ExtractedPlan['deductible'],
    outOfPocketMax: extracted.outOfPocketMax as ExtractedPlan['outOfPocketMax'],
    copays: (extracted.copays ?? {}) as ExtractedPlan['copays'],
    coinsurance: extracted.coinsurance as ExtractedPlan['coinsurance'],
    drugFormulary: extracted.drugFormulary as ExtractedPlan['drugFormulary'],
    hsaEligible: Boolean(extracted.hsaEligible),
    employerHsaContribution: extracted.employerHsaContribution as number | undefined,
    rawExtractionNotes: extracted.rawExtractionNotes as string[] | undefined,
    extractionConfidence: 0.9,
    _extractionConfidence: 0.9,
  }

  return plan
}

// ── Context-aware chat ───────────────────────────────────────────────────────

export interface ChatContext {
  planSummary: string   // Pre-formatted plan comparison text
  userSummary: string   // Pre-formatted user profile text
  topPick: string       // e.g. "BlueCross PPO Select"
  topPickSavings: number
}

export async function chatWithContext(
  userMessage: string,
  history: { role: 'user' | 'assistant'; content: string }[],
  context: ChatContext
): Promise<string> {
  const client = getClient()

  const systemPrompt = `You are a benefits advisor helping a user understand their health insurance options during open enrollment.

ANALYSIS CONTEXT:
${context.planSummary}

USER PROFILE:
${context.userSummary}

TOP RECOMMENDATION: ${context.topPick} (estimated savings: $${context.topPickSavings.toLocaleString()}/year)

INSTRUCTIONS:
- Answer questions about the plans using the data above
- Always cite specific plan names and dollar amounts
- When discussing "what if" scenarios, recalculate costs and clearly show the impact
- If a scenario would change the recommendation, say so explicitly
- End every response with a brief one-sentence reminder to verify with the carrier before enrolling
- Never make up data not present in the context; acknowledge uncertainty clearly
- Keep responses focused and under 350 words unless a scenario requires more detail`

  const messages: Anthropic.MessageParam[] = [
    ...history.map((m) => ({ role: m.role, content: m.content }) as Anthropic.MessageParam),
    { role: 'user', content: userMessage },
  ]

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1024,
    system: systemPrompt,
    messages,
  })

  const textBlock = response.content.find((b): b is Anthropic.TextBlock => b.type === 'text')
  return textBlock?.text ?? 'Unable to generate a response. Please try again.'
}
