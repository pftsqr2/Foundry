import type { Question, Tier } from '../../domain/types'
import { createRng, randomSeed, type QuestionSource, type Rng } from './core'
import { DIFFICULTY_SHIFT } from '../../config/learning'
import { FOUNDATION } from './foundation'
import { MATH_SOURCES } from './math'

const sources = new Map<string, QuestionSource>(MATH_SOURCES.map((s) => [s.skillId, s]))

/** Register an extra source (e.g. a hand-authored bank or ELA passage set). */
export function registerSource(source: QuestionSource) {
  sources.set(source.skillId, source)
}

export function getSource(skillId: string): QuestionSource {
  const s = sources.get(skillId)
  if (!s) throw new Error(`No question source for skill ${skillId}`)
  return s
}

/**
 * Difficulty shift (config DIFFICULTY_SHIFT): with 1, every tier is served one
 * step easier. "basic" becomes a foundation item, "standard" the original basic,
 * "advanced" the original standard. Conceptual items are unchanged. Questions
 * keep the requested tier label, so XP and mastery rules are untouched.
 * `original: true` serves the generator's own tier (used for Mastered stretch items).
 */
const SHIFTED: Record<Tier, Tier | 'foundation'> = { basic: 'foundation', standard: 'basic', advanced: 'standard', conceptual: 'conceptual' }

export function generateQuestion(skillId: string, tier: Tier, rng: Rng = createRng(randomSeed()), opts: { original?: boolean } = {}): Question {
  const src = getSource(skillId)
  if (opts.original || DIFFICULTY_SHIFT === 0 || tier === 'conceptual') return src.next(tier, rng)
  const target = SHIFTED[tier]
  if (target === 'foundation') {
    const f = FOUNDATION[skillId]
    return f ? f('basic', rng) : src.next('basic', rng)
  }
  return { ...src.next(target, rng), tier }
}

export function generateSet(skillId: string, tiers: Tier[], seed = randomSeed(), opts: { originalAdvanced?: boolean } = {}): Question[] {
  const rng = createRng(seed)
  return tiers.map((t) => generateQuestion(skillId, t, rng, { original: !!opts.originalAdvanced && t === 'advanced' }))
}
