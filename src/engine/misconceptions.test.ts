import { describe, expect, it } from 'vitest'
import { checkAnswer } from './answer/check'
import { createRng } from './generators/core'
import { MATH_SOURCES } from './generators/math'
import { MISCONCEPTIONS, classifyMiss, tagForAlmost } from './misconceptions'
import type { Question } from '../domain/types'

const q = (skillId: string, latex: string, form: 'any' | 'simplified' | 'factored' = 'any', mistakes?: Question['mistakes']): Question => ({
  id: 'q',
  skillId,
  subject: 'math',
  tier: 'standard',
  format: 'math_expression',
  prompt: '',
  answer: { kind: 'math', latex, form },
  solution: ['x'],
  mistakes,
})

const classify = (question: Question, input: string) => classifyMiss(question, input, checkAnswer(question.answer, input))

describe('misconception tagging', () => {
  it('tags "almost" answers by skill and reason', () => {
    expect(classify(q('simp-distribute', '-x-8', 'simplified'), 'x-8')).toBe('sign_distribution')
    expect(classify(q('frac-simplify', '\\frac{1}{2}', 'simplified'), '\\frac{4}{8}')).toBe('unsimplified_fraction')
    expect(classify(q('simp-like', '3x+2', 'simplified'), '2x+x+2')).toBe('like_terms')
    expect(classify(q('fact-gcf', '6(2x+3)', 'factored'), '2(6x+9)')).toBe('gcf_not_pulled')
    expect(classify(q('fact-trinomial', '(x+2)(x+3)', 'factored'), 'x^2+5x+6')).toBe('not_factored')
    expect(classify(q('simp-like', '3x+2', 'simplified'), '3y+2')).toBe('wrong_variable')
    expect(tagForAlmost('neg-muldiv', 'sign_error')).toBe('sign_rule_product')
  })
  it('tags plain misses that match a predicted mistake', () => {
    const add = q('frac-addsub', '\\frac{5}{6}', 'simplified', [{ latex: '\\frac{2}{5}', tag: 'add_denominators' }])
    expect(classify(add, '\\frac{2}{5}')).toBe('add_denominators')
    expect(classify(add, '\\frac{7}{9}')).toBe('other')
  })
  it('returns null for correct answers', () => {
    expect(classify(q('simp-like', '3x+2', 'simplified'), '2+3x')).toBeNull()
  })
  it('every tag has a label and an action tip', () => {
    for (const info of Object.values(MISCONCEPTIONS)) {
      expect(info.label.length).toBeGreaterThan(3)
      expect(info.tip.length).toBeGreaterThan(10)
    }
  })
  it('generator-predicted mistakes are never accepted as correct', () => {
    const rng = createRng(11)
    for (const src of MATH_SOURCES)
      for (const tier of ['basic', 'standard', 'advanced'] as const)
        for (let i = 0; i < 25; i++) {
          const question = src.next(tier, rng)
          for (const m of question.mistakes ?? []) {
            const verdict = checkAnswer(question.answer, m.latex).verdict
            if (verdict === 'correct') throw new Error(`${question.prompt}: mistake ${m.latex} is correct`)
          }
        }
  })
})
