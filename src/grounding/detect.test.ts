import { describe, it, expect } from 'vitest'
import { findUngroundedClaims } from './detect.js'

describe('findUngroundedClaims', () => {
  it('flags an invented currency when the knowledge base only states units', () => {
    const answer = 'Loan amounts from £1,000 to £25,000.'
    const context = 'Minimum loan amount: 1,000 units. Maximum loan amount: 25,000 units.'
    const claims = findUngroundedClaims(answer, context)
    expect(claims).toContainEqual({ type: 'currency', value: '£' })
    // the amounts themselves are grounded, so they must not be flagged
    expect(claims.find(c => c.type === 'amount')).toBeUndefined()
  })

  it('does not flag a currency that appears in the context', () => {
    const answer = 'The fee is £50.'
    const context = 'Standard fee is £50 per application.'
    expect(findUngroundedClaims(answer, context)).toEqual([])
  })

  it('flags a monetary amount that is not in the context', () => {
    const answer = 'You can borrow up to 50,000 units.'
    const context = 'Maximum loan amount: 25,000 units.'
    expect(findUngroundedClaims(answer, context)).toContainEqual({ type: 'amount', value: '50,000' })
  })

  it('flags an ungrounded percentage', () => {
    const answer = 'The rate is 5.5% APR.'
    const context = 'Rates vary by individual circumstances.'
    expect(findUngroundedClaims(answer, context)).toContainEqual({ type: 'percentage', value: '5.5%' })
  })

  it('flags currency words and codes not present in the context', () => {
    const answer = 'Repayments are made in pounds (GBP).'
    const context = 'Repayments follow the schedule in the policy.'
    const values = findUngroundedClaims(answer, context).map(c => c.value.toLowerCase())
    expect(values).toContain('pounds')
    expect(values).toContain('gbp')
  })

  it('does not flag plain step numbers or counts', () => {
    const answer = 'Follow these 3 steps: step 1, step 2, step 3.'
    const context = 'The process has several steps.'
    expect(findUngroundedClaims(answer, context)).toEqual([])
  })

  it('returns nothing when every figure is grounded', () => {
    const answer = 'Amounts run from 1,000 to 25,000 units.'
    const context = 'Minimum 1,000 units, maximum 25,000 units.'
    expect(findUngroundedClaims(answer, context)).toEqual([])
  })

  it('treats an empty context as grounding nothing', () => {
    const answer = 'The limit is £25,000.'
    const claims = findUngroundedClaims(answer, '')
    expect(claims).toContainEqual({ type: 'currency', value: '£' })
    expect(claims).toContainEqual({ type: 'amount', value: '25,000' })
  })
})
