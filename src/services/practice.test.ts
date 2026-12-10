import { describe, expect, it } from 'vitest'
import { SESSION_OPTIONS } from '../config/learning'
import { SKILLS } from '../content/curriculum'
import { generateQuestion } from '../engine/generators/registry'
import { buildSession, fallDurationMs, hintLadder, recoveryItems } from './practice'

describe('practice helpers', () => {
  it('every skill has a 3-step hint ladder', () => {
    for (const s of SKILLS) {
      const h = hintLadder(generateQuestion(s.id, 'standard'))
      expect(h).toHaveLength(3)
      expect(h.every((x) => x.length > 5)).toBe(true)
    }
  })

  it('session length matches the chosen option', () => {
    for (const o of SESSION_OPTIONS) expect(buildSession('eq-two-step', 'familiar', o.id)).toHaveLength(o.count)
  })

  it('Focus and Mastery Push include an explain item from Proficient up', () => {
    for (let i = 0; i < 10; i++) {
      expect(buildSession('frac-addsub', 'proficient', 'focus').some((q) => q.itemKind === 'explain')).toBe(true)
      expect(buildSession('frac-addsub', 'mastered', 'push').some((q) => q.itemKind === 'explain')).toBe(true)
    }
  })

  it('recovery warm-ups are basic items from the first prerequisite', () => {
    const items = recoveryItems('eq-two-step')
    expect(items).toHaveLength(2)
    expect(items.every((q) => q.tier === 'basic' && q.skillId === 'eq-one-step')).toBe(true)
    expect(recoveryItems('neg-addsub').every((q) => q.skillId === 'neg-addsub')).toBe(true)
  })

  it('Falling Blocks starts very slow, then ramps gently to a floor', () => {
    expect([0, 1, 2].map(fallDurationMs)).toEqual([18000, 16000, 14000])
    expect(fallDurationMs(3)).toBe(14000)
    expect(fallDurationMs(9)).toBe(8000)
    expect(fallDurationMs(50)).toBe(8000)
  })
})
