import type { AnswerFormat, MathForm, Question, Subject, Tier } from '../../domain/types'

/** Deterministic PRNG so seeds, tests and challenges are reproducible. */
export interface Rng {
  next(): number
  int(min: number, max: number): number
  pick<T>(xs: readonly T[]): T
  sign(): 1 | -1
  shuffle<T>(xs: readonly T[]): T[]
}

export function createRng(seed: number): Rng {
  let s = seed >>> 0 || 1
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const rng: Rng = {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (xs) => xs[Math.floor(next() * xs.length)],
    sign: () => (next() < 0.5 ? -1 : 1),
    shuffle: (xs) => {
      const a = [...xs]
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1))
        ;[a[i], a[j]] = [a[j], a[i]]
      }
      return a
    },
  }
  return rng
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 31)
}

/**
 * Anything that can supply questions for a skill: a parameterised generator
 * today, a hand-authored bank (or an ELA passage set) later.
 */
export interface QuestionSource {
  skillId: string
  subject: Subject
  /** Tiers this source can produce. */
  tiers: Tier[]
  next(tier: Tier, rng: Rng): Question
}

/** Adapter so hand-authored question banks plug in alongside generators. */
export function bankSource(skillId: string, subject: Subject, questions: Question[]): QuestionSource {
  const tiers = [...new Set(questions.map((q) => q.tier))]
  return {
    skillId,
    subject,
    tiers,
    next(tier, rng) {
      const pool = questions.filter((q) => q.tier === tier)
      return rng.pick(pool.length ? pool : questions)
    },
  }
}

let counter = 0
function qid(skillId: string, tier: Tier) {
  counter = (counter + 1) % 1e6
  return `${skillId}-${tier}-${Date.now().toString(36)}-${counter}`
}

/** Build a math-answer question. Prompt and solution steps are text with $...$ math. */
export function mathQ(
  skillId: string,
  tier: Tier,
  prompt: string,
  answerLatex: string,
  solution: string[],
  opts: { form?: MathForm; hint?: string; format?: AnswerFormat; mistakes?: Question['mistakes'] } = {},
): Question {
  const mistakes = opts.mistakes?.filter((m, i, all) => m.latex !== answerLatex && all.findIndex((x) => x.latex === m.latex) === i)
  return {
    id: qid(skillId, tier),
    skillId,
    subject: 'math',
    tier,
    format: opts.format ?? 'math_expression',
    prompt,
    answer: { kind: 'math', latex: answerLatex, form: opts.form ?? 'any' },
    solution,
    hint: opts.hint,
    ...(mistakes?.length ? { mistakes } : {}),
  }
}

export interface ChoiceItem {
  prompt: string
  correct: string
  wrong: string[]
  explain: string[]
}

/** Multiple-choice question with shuffled options. */
export function choiceQ(skillId: string, tier: Tier, item: ChoiceItem, rng: Rng, itemKind?: 'explain'): Question {
  const choices = rng.shuffle([item.correct, ...item.wrong])
  return {
    ...(itemKind ? { itemKind } : {}),
    id: qid(skillId, tier),
    skillId,
    subject: 'math',
    tier,
    format: 'multiple_choice',
    prompt: item.prompt,
    choices,
    answer: { kind: 'choice', correctIndex: choices.indexOf(item.correct) },
    solution: item.explain,
  }
}

// ---- small math helpers for generators ----

export function gcd(a: number, b: number): number {
  a = Math.abs(a)
  b = Math.abs(b)
  while (b) [a, b] = [b, a % b]
  return a
}

/** LaTeX for a reduced fraction n/d (handles sign and whole numbers). */
export function fracTex(n: number, d: number): string {
  if (d < 0) {
    n = -n
    d = -d
  }
  const g = gcd(n, d) || 1
  n /= g
  d /= g
  if (d === 1) return String(n)
  return n < 0 ? `-\\frac{${-n}}{${d}}` : `\\frac{${n}}{${d}}`
}

/** Raw (unreduced) fraction LaTeX. */
export function rawFrac(n: number, d: number): string {
  return n < 0 ? `-\\frac{${-n}}{${d}}` : `\\frac{${n}}{${d}}`
}

/** Wrap negatives in parentheses: (-3). */
export function p(n: number): string {
  return n < 0 ? `(${n})` : String(n)
}

/** Format a coefficient in front of a variable: 1x -> x, -1x -> -x. */
export function coef(c: number, v: string): string {
  if (c === 1) return v
  if (c === -1) return `-${v}`
  return `${c}${v}`
}

/** Join signed terms into a polynomial string: ["3x", "-2", "5"] -> "3x-2+5". */
export function joinTerms(terms: string[]): string {
  const nonEmpty = terms.filter((t) => t !== '' && t !== '0')
  if (nonEmpty.length === 0) return '0'
  return nonEmpty.map((t, i) => (i === 0 || t.startsWith('-') ? t : `+${t}`)).join('')
}

/** ax + b as LaTeX, simplified. */
export function linear(a: number, b: number, v = 'x'): string {
  return joinTerms([a === 0 ? '' : coef(a, v), b === 0 ? '' : String(b)])
}

/** Round to fixed decimals and drop trailing zeros. */
export function dec(n: number, places = 4): string {
  return String(Number(n.toFixed(places)))
}

export function nonZero(rng: Rng, min: number, max: number): number {
  let n = 0
  while (n === 0) n = rng.int(min, max)
  return n
}
