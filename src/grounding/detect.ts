/**
 * Deterministic grounding detector.
 *
 * Finds high-risk factual tokens in an answer that do not appear in the
 * grounding context (the knowledge base chunks and tool results). It focuses
 * on the values models are most prone to fabricate: currencies, monetary
 * amounts, and percentages. A governance document stating "25,000 units" must
 * not become "£25,000": the amount is grounded, but the currency is invented.
 */

export type UngroundedClaimType = 'currency' | 'amount' | 'percentage'

export interface UngroundedClaim {
  type: UngroundedClaimType
  value: string
}

const CURRENCY_SYMBOLS = ['£', '€', '¥', '₹', '₩', '₽', '₪', '₦', '$']
const CURRENCY_WORDS = /\b(?:GBP|USD|EUR|JPY|CNY|AUD|CAD|CHF|INR|ZAR|pounds?|dollars?|euros?|yen|rupees?|rand)\b/gi
const PERCENTAGE = /\b\d+(?:\.\d+)?\s?%/g
const THOUSANDS_AMOUNT = /\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b/g

/** Returns the factual tokens in `answer` that are not supported by `context`. */
export function findUngroundedClaims(answer: string, context: string): UngroundedClaim[] {
  const claims: UngroundedClaim[] = []
  const seen = new Set<string>()
  const ctxLower = context.toLowerCase()
  const ctxNoSpace = ctxLower.replace(/\s+/g, '')
  const ctxNoCommas = ctxLower.replace(/,/g, '')

  const add = (type: UngroundedClaimType, value: string) => {
    const key = `${type}:${value.toLowerCase()}`
    if (!seen.has(key)) {
      seen.add(key)
      claims.push({ type, value })
    }
  }

  for (const symbol of CURRENCY_SYMBOLS) {
    if (answer.includes(symbol) && !context.includes(symbol)) add('currency', symbol)
  }

  for (const match of answer.matchAll(CURRENCY_WORDS)) {
    if (!ctxLower.includes(match[0].toLowerCase())) add('currency', match[0])
  }

  for (const match of answer.matchAll(PERCENTAGE)) {
    if (!ctxNoSpace.includes(match[0].replace(/\s+/g, '').toLowerCase())) add('percentage', match[0].trim())
  }

  for (const match of answer.matchAll(THOUSANDS_AMOUNT)) {
    const value = match[0]
    if (!ctxLower.includes(value.toLowerCase()) && !ctxNoCommas.includes(value.replace(/,/g, ''))) {
      add('amount', value)
    }
  }

  return claims
}
