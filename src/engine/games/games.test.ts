import { describe, expect, it } from 'vitest'
import { checkAnswer } from '../answer/check'
import { createRng } from '../generators/core'
import { MATH_SOURCES } from '../generators/math'
import { allowedScopes, buildLeaderboard, defaultScope } from '../rankings'
import { toChoiceItem, toMatchPairs, toSpotMistake } from './adapter'

describe('game item adapter', () => {
  it('builds 3-choice items with exactly one correct answer for every skill', () => {
    const rng = createRng(5)
    for (const src of MATH_SOURCES) {
      for (const tier of ['basic', 'standard', 'advanced', 'conceptual'] as const) {
        for (let i = 0; i < 10; i++) {
          const q = src.next(tier, rng)
          const item = toChoiceItem(q, rng)
          expect(item.choices).toHaveLength(3)
          expect(new Set(item.choices).size).toBe(3)
          if (q.answer.kind === 'math') {
            const strip = (c: string) => c.replace(/^\$|\$$/g, '')
            const correct = item.choices.filter((c) => checkAnswer({ ...q.answer, form: 'any' } as never, strip(c)).verdict === 'correct')
            expect(correct).toEqual([item.choices[item.correctIndex]])
          }
        }
      }
    }
  })

  it('creates spot-the-mistake items whose fix restores the original step', () => {
    const rng = createRng(9)
    let made = 0
    for (const src of MATH_SOURCES) {
      const q = src.next('standard', rng)
      const item = toSpotMistake(q, rng)
      if (!item) continue
      made++
      expect(item.fixChoices).toHaveLength(3)
      expect(item.steps[item.brokenIndex]).not.toBe(item.fixChoices[item.fixIndex])
    }
    expect(made).toBeGreaterThan(8)
  })

  it('creates unique match pairs', () => {
    const rng = createRng(2)
    const qs = Array.from({ length: 12 }, () => MATH_SOURCES[0].next('basic', rng))
    const pairs = toMatchPairs(qs, 5)
    expect(pairs.length).toBeGreaterThan(2)
    expect(new Set(pairs.map((p) => p.right)).size).toBe(pairs.length)
  })
})

describe('rankings privacy', () => {
  const c = (id: string, value: number, optedIn = true) => ({ studentId: id, nickname: `N${id}`, schoolId: 's', optedIn, value })
  const field = Array.from({ length: 12 }, (_, i) => c(`s${i}`, 100 - i * 5))

  it('shows top N plus the viewer, never a bottom list', () => {
    const b = buildLeaderboard(field, 's10', 'math', 5)
    expect(b.top.map((t) => t.studentId)).toEqual(['s0', 's1', 's2', 's3', 's4'])
    expect(b.viewer?.studentId).toBe('s10')
    expect(b.viewer?.rank).toBe(11)
  })
  it('does not duplicate the viewer when they are in the top list', () => {
    const b = buildLeaderboard(field, 's1', 'math', 5)
    expect(b.viewer).toBeNull()
    expect(b.top.find((t) => t.isViewer)?.studentId).toBe('s1')
  })
  it('leaves out students who opted out', () => {
    const b = buildLeaderboard([c('a', 50), c('b', 90, false)], 'b', 'math')
    expect(b.top.map((t) => t.studentId)).toEqual(['a'])
    expect(b.viewerHidden).toBe(true)
  })
  it('only exposes nicknames', () => {
    const b = buildLeaderboard(field, 's0', 'math')
    expect(Object.keys(b.top[0])).not.toContain('firstName')
  })
  it('respects the admin global switch and class defaults', () => {
    expect(allowedScopes({ defaultRankingScope: 'school', allowGlobalRankings: false })).not.toContain('global')
    expect(defaultScope({ defaultRankingScope: 'school', allowGlobalRankings: false }, 'global')).toBe('school')
    expect(defaultScope({ defaultRankingScope: 'school', allowGlobalRankings: true }, 'class')).toBe('class')
  })
})

describe('choice items explain misses', () => {
  it('carries the solution and tags predicted-mistake distractors, never the answer', async () => {
    const { MATH_SOURCES } = await import('../generators/math')
    const { createRng } = await import('../generators/core')
    let tagged = 0
    for (const src of MATH_SOURCES) {
      const rng = createRng(7)
      for (let i = 0; i < 20; i++) {
        const q = src.next('standard', rng)
        const item = toChoiceItem(q, rng)
        expect(item.solution.length).toBeGreaterThan(0)
        expect(item.mistakeTags[item.correctIndex]).toBeNull()
        tagged += item.mistakeTags.filter(Boolean).length
      }
    }
    expect(tagged).toBeGreaterThan(20)
  })
})
