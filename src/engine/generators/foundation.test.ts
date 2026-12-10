import { describe, expect, it } from 'vitest'
import { SKILLS } from '../../content/curriculum'
import { checkAnswer, checkMath } from '../answer/check'
import { createRng } from './core'
import { FOUNDATION } from './foundation'
import { MATH_SOURCES } from './math'
import { generateQuestion, generateSet } from './registry'

describe('foundation items (difficulty shifted one step down)', () => {
  it('every skill has a foundation generator whose answer checks as correct', () => {
    for (const s of SKILLS) {
      const f = FOUNDATION[s.id]
      expect(f, s.id).toBeTruthy()
      const rng = createRng(11)
      for (let i = 0; i < 40; i++) {
        const q = f('basic', rng)
        expect(q.answer.kind).toBe('math')
        if (q.answer.kind !== 'math') continue
        expect(checkAnswer(q.answer, q.answer.latex).verdict, `${s.id}: ${q.prompt}`).toBe('correct')
        for (const m of q.mistakes ?? []) expect(checkMath(m.latex, q.answer.latex, q.answer.form).verdict, `${s.id} mistake ${m.latex}`).not.toBe('correct')
      }
    }
  })

  it('the registry serves basic as foundation, standard as the original basic, and keeps the tier label', () => {
    const basic = generateQuestion('mul-whole', 'basic', createRng(3))
    expect(basic.tier).toBe('basic')
    expect(Number(basic.answer.kind === 'math' ? basic.answer.latex : 0)).toBeLessThanOrEqual(45)
    const std = generateQuestion('mul-whole', 'standard', createRng(3))
    expect(std.tier).toBe('standard')
    expect(std.id).toContain('-basic-')
  })

  it('Mastered stretch items can still use the original advanced tier', () => {
    const [q] = generateSet('mul-whole', ['advanced'], 5, { originalAdvanced: true })
    expect(q.id).toContain('-advanced-')
    expect(MATH_SOURCES.length).toBe(SKILLS.length)
  })
})
