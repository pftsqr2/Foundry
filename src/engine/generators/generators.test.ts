import { describe, expect, it } from 'vitest'
import type { Tier } from '../../domain/types'
import { checkAnswer } from '../answer/check'
import { bankSource, createRng } from './core'
import { MATH_SOURCES } from './math'
import { generateSet } from './registry'

const TIERS: Tier[] = ['basic', 'standard', 'advanced', 'conceptual']

describe('question generators', () => {
  for (const source of MATH_SOURCES) {
    it(`${source.skillId}: every tier produces questions whose own answer checks as correct`, () => {
      const rng = createRng(42)
      for (const tier of TIERS) {
        for (let i = 0; i < 40; i++) {
          const q = source.next(tier, rng)
          expect(q.tier).toBe(tier)
          expect(q.skillId).toBe(source.skillId)
          expect(q.solution.length).toBeGreaterThan(0)
          const input = q.answer.kind === 'math' ? q.answer.latex : q.answer.kind === 'choice' ? q.answer.correctIndex : ''
          const r = checkAnswer(q.answer, input)
          if (r.verdict !== 'correct') throw new Error(`${q.prompt} -> ${JSON.stringify(q.answer)} gave ${r.verdict} ${r.reason}`)
        }
      }
    })
  }

  it('is reproducible for the same seed', () => {
    const a = generateSet('fact-trinomial', ['basic', 'standard', 'advanced'], 7).map((q) => q.prompt)
    const b = generateSet('fact-trinomial', ['basic', 'standard', 'advanced'], 7).map((q) => q.prompt)
    expect(a).toEqual(b)
  })

  it('accepts hand-authored banks through the same interface', () => {
    const bank = bankSource('custom', 'math', [
      {
        id: 'b1',
        skillId: 'custom',
        subject: 'math',
        tier: 'basic',
        format: 'numeric',
        prompt: '$2+2$',
        answer: { kind: 'math', latex: '4', form: 'any' },
        solution: ['$4$'],
      },
    ])
    expect(bank.next('basic', createRng(1)).id).toBe('b1')
  })
})
