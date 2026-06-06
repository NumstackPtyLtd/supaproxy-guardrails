import { describe, it, expect } from 'vitest'
import { GroundingGuardrail } from './index.js'
import type { GuardrailInput } from '../types.js'

const guard = new GroundingGuardrail()

function input(answer: string, metadata: Record<string, unknown>): GuardrailInput {
  return { query: answer, original: answer, context: { workspaceId: 'ws-1' }, metadata }
}

describe('GroundingGuardrail', () => {
  it('is a post-llm guardrail', () => {
    expect(guard.stage).toBe('post-llm')
    expect(guard.id).toBe('grounding-guard')
  })

  it('stays inert when the server does not drive it (no grounding metadata)', async () => {
    const out = await guard.process(input('The limit is £25,000.', {}))
    expect(out.action).toBe('continue')
    expect(out.annotations).toBeUndefined()
  })

  it('does nothing under open', async () => {
    const out = await guard.process(input('The limit is £25,000.', { grounding: 'open', knowledgeContext: '' }))
    expect(out.action).toBe('continue')
  })

  it('blocks an invented currency under strict', async () => {
    const out = await guard.process(input(
      'Loan amounts from £1,000 to £25,000.',
      { grounding: 'strict', knowledgeContext: 'Minimum 1,000 units, maximum 25,000 units.' },
    ))
    expect(out.action).toBe('block')
    expect(out.reason).toContain('£')
    expect(out.annotations).toContain('ungrounded:currency:£')
  })

  it('allows but flags an invented currency under grounded', async () => {
    const out = await guard.process(input(
      'Loan amounts from £1,000 to £25,000.',
      { grounding: 'grounded', knowledgeContext: 'Minimum 1,000 units, maximum 25,000 units.' },
    ))
    expect(out.action).toBe('continue')
    expect(out.annotations).toContain('ungrounded:currency:£')
  })

  it('passes a fully grounded answer under strict', async () => {
    const out = await guard.process(input(
      'Amounts run from 1,000 to 25,000 units.',
      { grounding: 'strict', knowledgeContext: 'Minimum 1,000 units, maximum 25,000 units.' },
    ))
    expect(out.action).toBe('continue')
    expect(out.annotations).toBeUndefined()
  })
})
