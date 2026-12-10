import type { Question, Tier } from '../../domain/types'
import { createRng, randomSeed, type QuestionSource, type Rng } from './core'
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

export function generateQuestion(skillId: string, tier: Tier, rng: Rng = createRng(randomSeed())): Question {
  return getSource(skillId).next(tier, rng)
}

export function generateSet(skillId: string, tiers: Tier[], seed = randomSeed()): Question[] {
  const rng = createRng(seed)
  return tiers.map((t) => generateQuestion(skillId, t, rng))
}
