import type { AlmostReason, MisconceptionTag, Question } from '../domain/types'
import { checkMath, type CheckResult } from './answer/check'

export interface MisconceptionInfo {
  /** Short, neutral label for the Bug Bank. */
  label: string
  /** Action-oriented nudge, phrased as a question to try. */
  tip: string
}

export const MISCONCEPTIONS: Record<MisconceptionTag, MisconceptionInfo> = {
  sign_error: { label: 'Sign slip', tip: 'Check the sign once more?' },
  sign_distribution: { label: 'Minus sign when distributing', tip: 'A minus in front of parentheses changes every sign inside. Check each one?' },
  partial_distribution: { label: 'Outside number missed a term', tip: 'Did the outside number reach every term inside the parentheses?' },
  sign_rule_product: { label: 'Sign rule for × and ÷', tip: 'Count the negative signs: even → positive, odd → negative.' },
  subtract_negative: { label: 'Subtracting a negative', tip: 'Subtracting a negative is adding. Rewrite it as addition first?' },
  unsimplified_fraction: { label: 'Fraction not fully simplified', tip: 'Can the top and bottom still share a factor?' },
  add_denominators: { label: 'Added the denominators', tip: 'Find a common denominator first, then add only the tops.' },
  reciprocal_wrong: { label: 'Flipped the wrong fraction', tip: 'When dividing, flip only the second fraction.' },
  like_terms: { label: 'Like terms left to combine', tip: 'Any like terms still left to combine?' },
  combine_unlike: { label: 'Combined unlike terms', tip: 'Only terms with the same variable and power can combine.' },
  gcf_not_pulled: { label: 'Common factor left inside', tip: 'Is there still a common factor inside the parentheses?' },
  not_factored: { label: 'Not written as a product', tip: 'Factored form is a product. What can you pull out?' },
  factor_signs: { label: 'Signs inside the factors', tip: 'Multiply your factors back out. Does the middle term match, sign included?' },
  decimal_place: { label: 'Decimal point placement', tip: 'Count the decimal places in both factors.' },
  partial_product: { label: 'A partial product went missing', tip: 'Multiply every place-value part, then add them all.' },
  inverse_operation: { label: 'Undid with the same operation', tip: 'Use the opposite operation on both sides.' },
  wrong_variable: { label: 'Different variable', tip: 'Use the same variable the question uses.' },
  order_less_than: { label: 'Order in “less than”', tip: '“5 less than x” starts with x: x − 5.' },
  other: { label: 'Other slip', tip: 'Compare your steps with the worked solution, one line at a time.' },
}

/** Maps an "almost there" reason to a misconception tag for the skill. */
export function tagForAlmost(skillId: string, reason: AlmostReason): MisconceptionTag {
  switch (reason) {
    case 'wrong_variable':
      return 'wrong_variable'
    case 'sign_error':
      if (skillId === 'simp-distribute') return 'sign_distribution'
      if (skillId === 'neg-muldiv') return 'sign_rule_product'
      if (skillId === 'neg-addsub') return 'subtract_negative'
      if (skillId === 'fact-trinomial') return 'factor_signs'
      return 'sign_error'
    case 'not_simplified':
      if (skillId.startsWith('frac-')) return 'unsimplified_fraction'
      if (skillId.startsWith('fact-')) return 'gcf_not_pulled'
      return 'like_terms'
    case 'wrong_form':
      return skillId.startsWith('fact-') ? 'not_factored' : 'other'
  }
}

/**
 * Tags a miss or near-miss. "Almost" results use the checker's reason;
 * plain misses are matched against the question's predicted mistakes.
 */
export function classifyMiss(q: Question, input: string | number, result: CheckResult): MisconceptionTag | null {
  if (result.verdict === 'correct' || result.verdict === 'invalid') return null
  if (result.verdict === 'almost' && result.reason) return tagForAlmost(q.skillId, result.reason)
  if (q.answer.kind === 'math' && q.mistakes) {
    for (const m of q.mistakes) {
      try {
        if (checkMath(String(input), m.latex, 'any').verdict === 'correct') return m.tag
      } catch {
        // ignore unparsable predictions
      }
    }
  }
  return 'other'
}

/** Feedback copy for a plain miss: calm, and pointing at the next action. */
export function missFeedback(tag: MisconceptionTag | null): string {
  if (!tag || tag === 'other') return 'Not yet. Let’s look at it one step at a time:'
  return `${MISCONCEPTIONS[tag].tip} Here’s the worked solution:`
}
