import type { MisconceptionTag, Question } from '../../domain/types'
import { checkMath } from '../answer/check'
import type { Rng } from '../generators/core'

/**
 * Generic item adapter: turns any Question (generated or hand-authored, any topic)
 * into the shapes the mini-games need.
 */

export interface ChoiceItem {
  questionId: string
  skillId: string
  tier: Question['tier']
  prompt: string
  /** Text with $...$ math. */
  choices: string[]
  correctIndex: number
  /** Worked steps, revealed one at a time after a miss ("Why?"). */
  solution: string[]
  /** Final answer as text with $...$ math. */
  answerText: string
  /** For each choice: the misconception it represents, when the generator predicted it. */
  mistakeTags: (MisconceptionTag | null)[]
}

export interface SpotMistakeItem {
  questionId: string
  skillId: string
  tier: Question['tier']
  prompt: string
  steps: string[]
  brokenIndex: number
  fixChoices: string[]
  fixIndex: number
}

export interface MatchPair {
  id: string
  skillId: string
  left: string
  right: string
}

const NUM = /-?\d+(\.\d+)?/g

/** Small, plausible changes to one number in a LaTeX string. */
function numberMutations(tex: string, rng: Rng): string[] {
  const matches = [...tex.matchAll(NUM)]
  const out = new Set<string>()
  for (const m of rng.shuffle(matches)) {
    const n = Number(m[0])
    const start = m.index ?? 0
    for (const d of rng.shuffle([1, -1, 2, -2, 10])) {
      let v = n + d
      if (d === 10) v = n * 10
      if (v === n) continue
      // keep the same decimal precision as the original
      const places = m[0].split('.')[1]?.length ?? 0
      const s = places ? v.toFixed(places) : String(v)
      const prev = tex[start - 1]
      // avoid producing "+-3"
      const replacement = s.startsWith('-') && (prev === '+' || prev === '-') ? s.slice(1) : s
      out.add(tex.slice(0, start) + replacement + tex.slice(start + m[0].length))
    }
  }
  return [...out]
}

function signMutation(tex: string): string | null {
  if (tex.startsWith('-')) return tex.slice(1)
  if (/^x=/.test(tex)) return tex.replace(/^x=(-?)/, (_, s) => (s ? 'x=' : 'x=-'))
  if (tex.includes('+')) return tex.replace('+', '-')
  if (tex.includes('-')) return tex.replace('-', '+')
  return `-${tex}`
}

function equivalentTo(candidate: string, answer: string): boolean {
  try {
    const r = checkMath(candidate, answer, 'any')
    return r.verdict === 'correct' || r.verdict === 'invalid'
  } catch {
    return true
  }
}

/** Three-choice version of a question (for Falling Blocks and duels). */
export function toChoiceItem(q: Question, rng: Rng, count = 3): ChoiceItem {
  if (q.answer.kind === 'choice' && q.choices) {
    const correct = q.choices[q.answer.correctIndex]
    const others = rng.shuffle(q.choices.filter((_, i) => i !== (q.answer as { correctIndex: number }).correctIndex)).slice(0, count - 1)
    const choices = rng.shuffle([correct, ...others])
    return {
      questionId: q.id,
      skillId: q.skillId,
      tier: q.tier,
      prompt: q.prompt,
      choices,
      correctIndex: choices.indexOf(correct),
      solution: q.solution,
      answerText: correct,
      mistakeTags: choices.map(() => null),
    }
  }
  if (q.answer.kind !== 'math') throw new Error('Unsupported question for choice item')
  const answer = q.answer.latex
  // Predicted mistakes make the best distractors: a wrong pick then tells us why.
  const predicted = rng.shuffle([...(q.mistakes ?? [])])
  const tagOf = new Map<string, MisconceptionTag>()
  for (const m of predicted) if (!tagOf.has(m.latex)) tagOf.set(m.latex, m.tag)
  const pool = [...predicted.map((m) => m.latex), signMutation(answer), ...numberMutations(answer, rng)].filter((x): x is string => !!x)
  const distractors: string[] = []
  for (const d of pool) {
    if (distractors.length >= count - 1) break
    if (d !== answer && !distractors.includes(d) && !equivalentTo(d, answer)) distractors.push(d)
  }
  let k = 3
  while (distractors.length < count - 1) {
    const fallback = `${answer}+${k++}`
    if (!equivalentTo(fallback, answer)) distractors.push(fallback)
  }
  const raw = rng.shuffle([answer, ...distractors])
  const choices = raw.map((c) => `$${c}$`)
  return {
    questionId: q.id,
    skillId: q.skillId,
    tier: q.tier,
    prompt: q.prompt,
    choices,
    correctIndex: choices.indexOf(`$${answer}$`),
    solution: q.solution,
    answerText: `$${answer}$`,
    mistakeTags: raw.map((c) => (c === answer ? null : (tagOf.get(c) ?? null))),
  }
}

/** Worked solution with one broken step (a changed number) to find and fix. */
export function toSpotMistake(q: Question, rng: Rng): SpotMistakeItem | null {
  if (q.answer.kind !== 'math') return null
  const steps = [...q.solution]
  const last = `Answer: $${q.answer.latex}$`
  if (!steps[steps.length - 1]?.includes(q.answer.latex)) steps.push(last)
  // Only break the math part of a step (between $...$) so the text stays readable.
  const candidates = steps
    .map((s, i) => ({ s, i, math: s.split('$').filter((_, j) => j % 2 === 1) }))
    .filter((c) => c.math.some((m) => /\d/.test(m)))
  if (!candidates.length) return null
  const target = rng.pick(candidates)
  const parts = target.s.split('$')
  const mathIdx = parts.map((_, j) => j).filter((j) => j % 2 === 1 && /\d/.test(parts[j]))
  const j = rng.pick(mathIdx)
  const mutations = numberMutations(parts[j], rng).filter((m) => m !== parts[j])
  if (mutations.length < 3) return null
  const broken = (m: string) => parts.map((p, k) => (k === j ? m : p)).join('$')
  const shown = [...steps]
  shown[target.i] = broken(mutations[0])
  const fixChoices = rng.shuffle([target.s, broken(mutations[1]), broken(mutations[2])])
  return {
    questionId: q.id,
    skillId: q.skillId,
    tier: q.tier,
    prompt: q.prompt,
    steps: shown,
    brokenIndex: target.i,
    fixChoices,
    fixIndex: fixChoices.indexOf(target.s),
  }
}

/** Pairs for Match & Translate: the problem (or phrase) on the left, its value or expression on the right. */
export function toMatchPairs(questions: Question[], max = 5): MatchPair[] {
  const pairs: MatchPair[] = []
  const rights = new Set<string>()
  for (const q of questions) {
    if (pairs.length >= max) break
    let left: string | null = null
    let right: string | null = null
    if (q.answer.kind === 'math') {
      const quoted = q.prompt.match(/"([^"]+)"/)
      const math = q.prompt.match(/\$([^$]+)\$\s*$/)
      left = quoted ? quoted[1] : math ? `$${math[1]}$` : null
      right = `$${q.answer.latex}$`
    } else if (q.answer.kind === 'choice' && q.choices) {
      const term = q.prompt.match(/^What does (.+) mean\?$/)
      left = term ? term[1] : q.prompt
      right = q.choices[q.answer.correctIndex]
    }
    if (!left || !right || rights.has(right) || right.length > 60) continue
    rights.add(right)
    pairs.push({ id: q.id, skillId: q.skillId, left, right })
  }
  return pairs
}
