import { describe, expect, it } from 'vitest'
import { DAY_MS, RETENTION, XP_BY_TIER } from '../config/learning'
import type { Attempt, Outcome, Tier } from '../domain/types'
import {
  applyAttempt,
  applyPlacement,
  applyRetention,
  diagnosticPlacement,
  isRetentionDue,
  levelForXp,
  newProgress,
  stageFromEvidence,
  xpFor,
} from './mastery'

let n = 0
function attempt(tier: Tier, outcome: Outcome = 'correct', at = 1000 + n, itemKind?: 'explain'): Attempt {
  n++
  return {
    ...(itemKind ? { itemKind } : {}),
    id: `a${n}`,
    studentId: 's1',
    skillId: 'k1',
    subject: 'math',
    questionId: `q${n}`,
    tier,
    outcome,
    almostReason: null,
    xp: xpFor(tier, outcome),
    context: 'practice',
    at,
  }
}

/** Replays attempts through applyAttempt like the app does. */
function replay(attempts: Attempt[], start = newProgress('s1', 'k1', 'math', 0)) {
  let p = start
  const seen: Attempt[] = []
  for (const a of attempts) {
    seen.push(a)
    p = applyAttempt(p, a, seen, a.at).progress
  }
  return p
}

describe('XP', () => {
  it('weights XP by tier', () => {
    expect(xpFor('basic', 'correct')).toBe(XP_BY_TIER.basic)
    expect(xpFor('standard', 'correct')).toBe(20)
    expect(xpFor('advanced', 'correct')).toBe(40)
    expect(xpFor('conceptual', 'correct')).toBe(40)
  })
  it('gives partial XP for a correct retry and none for misses', () => {
    expect(xpFor('standard', 'almost_retry_correct')).toBe(10)
    expect(xpFor('standard', 'almost_retry_incorrect')).toBe(0)
    expect(xpFor('advanced', 'incorrect')).toBe(0)
  })
  it('never subtracts XP', () => {
    const p = replay([attempt('standard'), attempt('standard', 'incorrect'), attempt('basic', 'incorrect')])
    expect(p.xp).toBe(20)
  })
  it('awards no XP for diagnostic answers', () => {
    expect(xpFor('advanced', 'correct', 'diagnostic')).toBe(0)
  })
  it('computes levels from total XP', () => {
    expect(levelForXp(0).level).toBe(1)
    expect(levelForXp(99).level).toBe(1)
    expect(levelForXp(100).level).toBe(2)
    expect(levelForXp(300).level).toBe(3)
    expect(levelForXp(150).progress).toBeCloseTo(0.25)
  })
})

describe('mastery stage transitions', () => {
  it('starts at Attempted after any attempt', () => {
    expect(replay([attempt('basic', 'incorrect')]).stage).toBe('attempted')
  })
  it('reaches Familiar with enough XP and correct answers', () => {
    expect(replay([attempt('standard'), attempt('standard')]).stage).toBe('familiar')
  })
  it('requires standard-tier evidence for Proficient, not just XP', () => {
    const basicsOnly = Array.from({ length: 14 }, () => attempt('basic'))
    const p = replay(basicsOnly)
    expect(p.xp).toBe(140)
    expect(p.stage).toBe('familiar')
    expect(replay([...basicsOnly.slice(0, 6), attempt('standard'), attempt('standard'), attempt('standard')]).stage).toBe(
      'proficient',
    )
  })
  it('requires an "explain it to a 5-year-old" item for Mastered', () => {
    const base = [...Array.from({ length: 4 }, () => attempt('standard')), ...Array.from({ length: 5 }, () => attempt('advanced'))]
    expect(replay([...base, attempt('conceptual'), attempt('conceptual')]).stage).toBe('proficient')
    expect(replay([...base, attempt('conceptual', 'correct', undefined, 'explain')]).stage).toBe('mastered')
  })
  it('requires advanced and conceptual evidence for Mastered', () => {
    const noConceptual = replay([
      ...Array.from({ length: 4 }, () => attempt('standard')),
      ...Array.from({ length: 6 }, () => attempt('advanced')),
    ])
    expect(noConceptual.xp).toBeGreaterThanOrEqual(300)
    expect(noConceptual.stage).toBe('proficient')
    const withConceptual = replay([
      ...Array.from({ length: 4 }, () => attempt('standard')),
      ...Array.from({ length: 5 }, () => attempt('advanced')),
      attempt('conceptual', 'correct', undefined, 'explain'),
    ])
    expect(withConceptual.stage).toBe('mastered')
    expect(withConceptual.masteredAt).not.toBeNull()
    expect(withConceptual.retentionDueAt).toBe(withConceptual.masteredAt! + RETENTION.delayDays * DAY_MS)
  })
  it('never moves a stage down', () => {
    const p = replay([attempt('standard'), attempt('standard')])
    const later = replay(Array.from({ length: 10 }, () => attempt('basic', 'incorrect')), p)
    expect(later.stage).toBe('familiar')
  })
  it('evidence alone never grants Locked Mastery', () => {
    const many = Array.from({ length: 30 }, (_, i) => (i % 3 === 0 ? attempt('conceptual', 'correct', undefined, 'explain') : attempt('advanced')))
    expect(stageFromEvidence(2000, many)).toBe('mastered')
  })
})

describe('diagnostic placement', () => {
  it('places by tier evidence', () => {
    expect(diagnosticPlacement({ basicCorrect: true, standardCorrect: true, advancedCorrect: true })).toBe('proficient')
    expect(diagnosticPlacement({ basicCorrect: true, standardCorrect: true, advancedCorrect: false })).toBe('familiar')
    expect(diagnosticPlacement({ basicCorrect: false, standardCorrect: false, advancedCorrect: false })).toBe('attempted')
  })
  it('acts as a floor that later practice cannot undercut', () => {
    const placed = applyPlacement(newProgress('s1', 'k1', 'math', 0), 'proficient', 0)
    expect(placed.stage).toBe('proficient')
    const after = replay([attempt('basic', 'incorrect')], placed)
    expect(after.stage).toBe('proficient')
  })
  it('never lowers an existing higher stage', () => {
    const p = { ...newProgress('s1', 'k1', 'math', 0), stage: 'mastered' as const }
    expect(applyPlacement(p, 'familiar', 0).stage).toBe('mastered')
  })
})

describe('30-day Locked Mastery check', () => {
  const masteredAt = 10 * DAY_MS
  const mastered = {
    ...newProgress('s1', 'k1', 'math', 0),
    stage: 'mastered' as const,
    xp: 400,
    masteredAt,
    retentionDueAt: masteredAt + 30 * DAY_MS,
  }

  it('is not due before 30 days', () => {
    expect(isRetentionDue(mastered, masteredAt + 29 * DAY_MS)).toBe(false)
    expect(() => applyRetention(mastered, 3, masteredAt + 29 * DAY_MS)).toThrow()
  })
  it('locks the skill when every retention question is correct', () => {
    const now = masteredAt + 30 * DAY_MS
    expect(isRetentionDue(mastered, now)).toBe(true)
    const p = applyRetention(mastered, 3, now)
    expect(p.stage).toBe('locked')
    expect(p.lockedAt).toBe(now)
    expect(p.retention).toEqual([{ at: now, passed: true }])
  })
  it('keeps Mastered, recommends review, and allows a later retry on a miss', () => {
    const now = masteredAt + 31 * DAY_MS
    const p = applyRetention(mastered, 2, now)
    expect(p.stage).toBe('mastered')
    expect(p.reviewRecommended).toBe(true)
    expect(isRetentionDue(p, now + DAY_MS)).toBe(false)
    expect(isRetentionDue(p, now + RETENTION.retryAfterDays * DAY_MS)).toBe(true)
    expect(applyRetention(p, 3, now + RETENTION.retryAfterDays * DAY_MS).stage).toBe('locked')
  })
  it('locked mastery is permanent', () => {
    const locked = applyRetention(mastered, 3, masteredAt + 30 * DAY_MS)
    const after = replay([attempt('basic', 'incorrect')], locked)
    expect(after.stage).toBe('locked')
  })
})
