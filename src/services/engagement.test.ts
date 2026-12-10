import { describe, expect, it } from 'vitest'
import { DAY_MS } from '../config/learning'
import type { Attempt, BugBankEntry, MisconceptionTag } from '../domain/types'
import { pickWeakSet, summarise } from './bugBank'
import { weekStart, weeklyGoal } from './engagement'

const at = (t: number, context: Attempt['context'] = 'practice'): Attempt => ({
  id: String(t), studentId: 's', skillId: 'k', subject: 'math', questionId: 'q', tier: 'basic', outcome: 'correct', almostReason: null, xp: 10, context, at: t,
})

describe('weekly participation goal', () => {
  // Wednesday 2026-12-09 15:00 local
  const wed = new Date(2026, 11, 9, 15).getTime()
  it('starts the week on Monday', () => {
    expect(new Date(weekStart(wed)).getDay()).toBe(1)
  })
  it('counts distinct practice days this week, ignoring diagnostics and last week', () => {
    const mon = weekStart(wed) + 10 * 3600 * 1000
    const g = weeklyGoal([at(mon), at(mon + 3600_000), at(wed), at(mon + DAY_MS, 'diagnostic'), at(mon - DAY_MS)], wed)
    expect(g.days.slice(0, 3)).toEqual([true, false, true])
    expect(g.count).toBe(2)
    expect(g.met).toBe(false)
    expect(g.todayIndex).toBe(2)
  })
  it('is met at three days', () => {
    const mon = weekStart(wed) + 3600_000
    expect(weeklyGoal([at(mon), at(mon + DAY_MS), at(wed)], wed).met).toBe(true)
  })
})

describe('Bug Bank', () => {
  const e = (id: string, tag: MisconceptionTag, t: number, resolved = false): BugBankEntry => ({
    id, studentId: 's', skillId: 'k', subject: 'math', tag, question: {} as never, studentAnswer: '', at: t, resolved, reviewCount: 0,
  })
  const entries = [e('a', 'sign_error', 1), e('b', 'sign_error', 2), e('c', 'sign_error', 3), e('d', 'like_terms', 4), e('e', 'add_denominators', 5), e('f', 'like_terms', 6), e('g', 'sign_error', 7, true)]
  it('summarises open entries by misconception', () => {
    const s = summarise(entries)
    expect(s.fixed).toBe(1)
    expect(s.byTag[0]).toEqual({ tag: 'sign_error', count: 3 })
  })
  it('picks a varied weak set, most frequent misconception first', () => {
    const set = pickWeakSet(entries, 5).map((x) => x.id)
    expect(set).toHaveLength(5)
    expect(set.slice(0, 3)).toEqual(['c', 'f', 'e'])
    expect(set).not.toContain('g')
  })
})
