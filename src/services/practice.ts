import { SESSION_OPTIONS, type SessionOptionId } from '../config/learning'
import { skillById } from '../content/curriculum'
import type { MasteryStage, Question } from '../domain/types'
import { createRng, randomSeed } from '../engine/generators/core'
import { explainQuestion } from '../engine/generators/math'
import { generateQuestion, generateSet } from '../engine/generators/registry'
import { tiersForStage } from '../engine/mastery'

/** Three-step hint ladder: where to start → the key idea → one worked step. */
export function hintLadder(q: Question): [string, string, string] {
  if (q.hints) return q.hints
  const skill = skillById(q.skillId)
  const start = skill?.hintStart ?? 'Read the question again and name what it asks for.'
  const concept = skill?.hintConcept ?? 'Which rule from the concept card fits here?'
  const usesChoices = q.format === 'multiple_choice' || q.format === 'segment_select'
  const step = usesChoices
    ? 'Rule out the choices you know are wrong, then compare the ones left.'
    : q.solution[0]
      ? `First step: ${q.solution[0]}`
      : 'Write the first step on paper, then check it.'
  return [start, concept, step]
}

/** 1–2 easy items from the first prerequisite (or the same skill), shown as a neutral "Warm-up". */
export function recoveryItems(skillId: string, count = 2): Question[] {
  const skill = skillById(skillId)
  const source = skill?.prerequisites[0] ?? skillId
  return Array.from({ length: count }, (_, i) => {
    const q = generateQuestion(source, 'basic')
    return { ...q, id: `warm-${i}-${q.id}` }
  })
}

/** Builds a set of the chosen length. At Proficient and up, Focus and Mastery Push include one "explain it simply" item. */
export function buildSession(skillId: string, stage: MasteryStage, option: SessionOptionId): Question[] {
  const count = SESSION_OPTIONS.find((o) => o.id === option)?.count ?? 5
  const base = tiersForStage(stage)
  const tiers = Array.from({ length: count }, (_, i) => base[i % base.length])
  const seed = randomSeed()
  const qs = generateSet(skillId, tiers, seed, { originalAdvanced: stage === 'mastered' || stage === 'locked' })
  const needsExplain = option !== 'warmup' && (stage === 'proficient' || stage === 'mastered' || stage === 'locked')
  if (needsExplain && !qs.some((q) => q.itemKind === 'explain')) {
    const ex = explainQuestion(skillId, createRng(seed + 1))
    if (ex) {
      const at = qs.findIndex((q) => q.tier === 'conceptual')
      qs[at >= 0 ? at : qs.length - 1] = ex
    }
  }
  return qs
}

/** Slow start (18/16/14 s, slow enough to type but clearly moving), then a ramp down to an 8 s floor. */
export function fallDurationMs(idx: number): number {
  const slow = [18, 16, 14]
  return (idx < slow.length ? slow[idx] : Math.max(8, 14 - (idx - slow.length))) * 1000
}

