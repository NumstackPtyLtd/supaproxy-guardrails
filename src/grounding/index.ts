import type { GuardrailPlugin, GuardrailInput, GuardrailOutput } from '../types.js'
import { findUngroundedClaims } from './detect.js'

type GroundingLevel = 'strict' | 'grounded' | 'open'

function normaliseLevel(value: unknown): GroundingLevel {
  return value === 'strict' || value === 'open' ? value : 'grounded'
}

/**
 * Post-LLM grounding guard.
 *
 * Verifies that the model's answer does not introduce currencies, monetary
 * amounts, or percentages absent from the knowledge base and tool results.
 * It is driven by the workspace grounding level, which the server passes in
 * `metadata.grounding`, alongside the grounding text in
 * `metadata.knowledgeContext`. Under strict an ungrounded answer is blocked;
 * under grounded it is allowed but flagged for the audit trail; under open the
 * guard does nothing.
 */
export class GroundingGuardrail implements GuardrailPlugin {
  readonly id = 'grounding-guard'
  readonly name = 'Grounding Guard'
  readonly description = 'Checks answers against the knowledge base and tools, and stops invented facts such as a currency that was never provided.'
  readonly version = '0.1.0'
  readonly author = 'SupaProxy'
  readonly stage = 'post-llm' as const
  readonly configSchema = { fields: [] }

  async process(input: GuardrailInput): Promise<GuardrailOutput> {
    const raw = input.metadata?.grounding
    // Only act when the server drives the guard; otherwise stay inert.
    if (raw === undefined) return { action: 'continue' }

    const level = normaliseLevel(raw)
    if (level === 'open') return { action: 'continue' }

    const context = typeof input.metadata?.knowledgeContext === 'string' ? input.metadata.knowledgeContext : ''
    const claims = findUngroundedClaims(input.query, context)
    if (claims.length === 0) return { action: 'continue' }

    const annotations = claims.map(c => `ungrounded:${c.type}:${c.value}`)
    const values = claims.map(c => c.value).join(', ')

    if (level === 'strict') {
      return {
        action: 'block',
        reason: `This answer was withheld because it states information not found in the knowledge base or tools: ${values}.`,
        annotations,
        metadata: { ungroundedClaims: claims },
      }
    }

    return { action: 'continue', annotations, metadata: { ungroundedClaims: claims } }
  }
}
