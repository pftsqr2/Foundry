import type { AlmostReason, AnswerSpec, MathForm } from '../../domain/types'
import { ParseError, parseLatex, renameVars, variablesOf, containsNode, type Node } from './ast'
import { P, evaluate, toPoly, type Poly } from './poly'
import { Q, gcd } from './rational'

export type Verdict = 'correct' | 'almost' | 'incorrect' | 'invalid'

export interface CheckResult {
  verdict: Verdict
  reason?: AlmostReason
  hint?: string
}

const HINTS: Record<AlmostReason, string> = {
  not_simplified:
    'Your answer has the right value, but it can be simplified more. Check for like terms, common factors, or parentheses you can still clear.',
  wrong_variable: 'Your work looks right, but check which variable the question uses.',
  sign_error: 'So close! Check your signs. Look carefully at each + and − as you work.',
  wrong_form: 'Your value is right. Check the form the question asks for.',
}

function formHint(form: MathForm): string {
  switch (form) {
    case 'factored':
      return 'Your value is right. The question asks for factored form: write it as a product, and pull out every common factor.'
    case 'fraction':
      return 'Your value is right. Write it as a fraction in lowest terms.'
    case 'decimal':
      return 'Your value is right. Write it as a decimal.'
    default:
      return HINTS.wrong_form
  }
}

function almost(reason: AlmostReason, hint?: string): CheckResult {
  return { verdict: 'almost', reason, hint: hint ?? HINTS[reason] }
}

// ---------------------------------------------------------------------------
// Equivalence

const SAMPLE_POINTS = [1.37, -2.11, 0.53, 3.29, -0.71]

function equivalent(a: Node, b: Node): boolean {
  const pa = toPoly(a)
  const pb = toPoly(b)
  if (pa && pb) return P.equal(pa, pb)
  const vars = [...new Set([...variablesOf(a), ...variablesOf(b)])]
  return SAMPLE_POINTS.every((_, i) => {
    const env: Record<string, number> = {}
    vars.forEach((v, j) => (env[v] = SAMPLE_POINTS[(i + j) % SAMPLE_POINTS.length]))
    const x = evaluate(a, env)
    const y = evaluate(b, env)
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false
    return Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x), Math.abs(y))
  })
}

// ---------------------------------------------------------------------------
// Form checks

/** Flatten a sum into signed terms. */
function terms(n: Node): Node[] {
  if (n.t === 'add') return n.args.flatMap(terms)
  if (n.t === 'neg' && n.arg.t === 'add') return [n] // -(a+b) is not flat: keep as a single term
  return [n]
}

function isPlainInt(n: Node): boolean {
  return n.t === 'num' && Q.isInt(n.v) && n.v.n >= 0
}

/** A simplified numeric constant: integer, decimal, or a/b in lowest terms. */
function isSimplifiedNumber(n: Node): boolean {
  if (n.t === 'neg') return isSimplifiedNumber(n.arg) && n.arg.t !== 'neg'
  if (n.t === 'num') return true
  if (n.t === 'div') {
    if (!isPlainInt(n.num) || !isPlainInt(n.den)) return false
    const a = (n.num as { v: { n: number } }).v.n
    const b = (n.den as { v: { n: number } }).v.n
    return b > 1 && gcd(a, b) === 1
  }
  return false
}

/** A monomial written simply: [coefficient] * distinct variables with integer powers. */
function isSimpleMonomial(n: Node): boolean {
  if (n.t === 'neg') return n.arg.t !== 'neg' && isSimpleMonomial(n.arg)
  if (isSimplifiedNumber(n)) return true
  if (n.t === 'var') return true
  if (n.t === 'pow') return n.base.t === 'var' && isPlainInt(n.exp) && (n.exp as { v: { n: number } }).v.n >= 2
  if (n.t === 'div') {
    // like x/2 or 3x/4: monomial over an integer with no common factor
    if (!isPlainInt(n.den)) return false
    const den = (n.den as { v: { n: number } }).v.n
    if (den <= 1 || !isSimpleMonomial(n.num) || isSimplifiedNumber(n.num)) return false
    const p = toPoly(n.num)
    return !!p && P.content(p) % den !== 0 && gcd(P.content(p), den) === 1
  }
  if (n.t === 'mul') {
    let coeffs = 0
    const seen = new Set<string>()
    for (const f of n.args) {
      if (isSimplifiedNumber(f)) {
        coeffs++
        // "1x" is not simplified
        if (f.t === 'num' && Q.eq(f.v, Q.one)) return false
        continue
      }
      const v = f.t === 'var' ? f.name : f.t === 'pow' && f.base.t === 'var' ? f.base.name : null
      if (!v || seen.has(v) || !isSimpleMonomial(f)) return false
      seen.add(v)
    }
    // coefficient must come first and appear at most once
    return coeffs <= 1 && (coeffs === 0 || isSimplifiedNumber(n.args[0]))
  }
  return false
}

function monomialKey(n: Node): string | null {
  const p = toPoly(n)
  if (!p || p.size !== 1) return p && p.size === 0 ? '0' : null
  return [...p.keys()][0]
}

/** Fully simplified polynomial: sum of simple monomials with no repeated like terms and no zero terms. */
export function isSimplifiedExpression(n: Node): boolean {
  const ts = terms(n)
  const keys = new Set<string>()
  for (const t of ts) {
    if (!isSimpleMonomial(t)) return false
    const k = monomialKey(t)
    if (k === null || k === '0' || keys.has(k)) return ts.length === 1 && k === '0'
    keys.add(k)
  }
  return true
}

function factorsOf(n: Node): Node[] {
  if (n.t === 'neg') return factorsOf(n.arg)
  if (n.t === 'mul') return n.args.flatMap(factorsOf)
  if (n.t === 'paren') return factorsOf(n.arg).length > 1 && n.arg.t === 'mul' ? factorsOf(n.arg) : [n]
  return [n]
}

function nonConstantFactors(n: Node): Poly[] {
  const out: Poly[] = []
  for (const f of factorsOf(n)) {
    if (f.t === 'pow') {
      const base = toPoly(f.base)
      const e = toPoly(f.exp)
      const k = e && P.constantValue(e)
      if (base && !P.isConstant(base) && k && Q.isInt(k)) for (let i = 0; i < k.n; i++) out.push(base)
      continue
    }
    const p = toPoly(f)
    if (p && !P.isConstant(p)) out.push(p)
  }
  return out
}

function isFactored(student: Node, expected: Node): boolean {
  const sf = nonConstantFactors(student)
  const ef = nonConstantFactors(expected)
  if (sf.length < ef.length) return false
  // every factor must have its common factor pulled out and be written simply
  for (const f of factorsOf(student)) {
    const inner = f.t === 'paren' ? f.arg : f.t === 'pow' && f.base.t === 'paren' ? f.base.arg : f
    const p = toPoly(inner)
    if (!p) return false
    if (!P.isConstant(p) && P.content(p) !== 1) return false
    if (!P.isConstant(p) && !isSimplifiedExpression(inner)) return false
  }
  return true
}

function hasDecimal(n: Node): boolean {
  return containsNode(n, (x) => x.t === 'num' && x.decimal)
}

function hasFraction(n: Node): boolean {
  return containsNode(n, (x) => x.t === 'div')
}

/** Returns an almost-result when an equivalent answer is not in the required form. */
function formProblem(student: Node, expected: Node, form: MathForm): CheckResult | null {
  switch (form) {
    case 'any':
      return null
    case 'simplified':
      return isSimplifiedExpression(student) ? null : almost('not_simplified')
    case 'factored': {
      if (factorsOf(student).length < 2 && nonConstantFactors(expected).length >= 1)
        return almost('wrong_form', formHint('factored'))
      return isFactored(student, expected) ? null : almost('not_simplified', formHint('factored'))
    }
    case 'fraction':
      if (hasDecimal(student)) return almost('wrong_form', formHint('fraction'))
      return isSimplifiedExpression(student) ? null : almost('not_simplified', formHint('fraction'))
    case 'decimal':
      return hasFraction(student) ? almost('wrong_form', formHint('decimal')) : null
  }
}

// ---------------------------------------------------------------------------
// Near-miss detection

function signFlipped(student: Node, expected: Node): boolean {
  if (equivalent(student, { t: 'neg', arg: expected })) return true
  const ps = toPoly(student)
  const pe = toPoly(expected)
  if (!ps || !pe || ps.size !== pe.size) return false
  let flips = 0
  for (const [k, c] of pe) {
    const o = ps.get(k)
    if (!o) return false
    if (Q.eq(o, c)) continue
    if (Q.eq(o, Q.neg(c))) flips++
    else return false
  }
  return flips === 1
}

function permutations<T>(xs: T[]): T[][] {
  if (xs.length <= 1) return [xs]
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]))
}

function wrongVariable(student: Node, expected: Node): boolean {
  const sv = [...variablesOf(student)].sort()
  const ev = [...variablesOf(expected)].sort()
  if (sv.length === 0 || sv.length !== ev.length || sv.join() === ev.join() || sv.length > 3) return false
  return permutations(ev).some((perm) => {
    const map: Record<string, string> = {}
    sv.forEach((v, i) => (map[v] = perm[i]))
    return equivalent(renameVars(student, map), expected)
  })
}

// ---------------------------------------------------------------------------
// Equation answers ("x = 3"): accept "3", "x=3" or "3=x".

function solvedValue(n: Node): { variable: string | null; value: Node } | null {
  if (n.t !== 'eq') return { variable: null, value: n }
  if (n.left.t === 'var' && variablesOf(n.right).size === 0) return { variable: n.left.name, value: n.right }
  if (n.right.t === 'var' && variablesOf(n.left).size === 0) return { variable: n.right.name, value: n.left }
  return null
}

function checkEquation(student: Node, expected: Node, form: MathForm): CheckResult {
  const e = solvedValue(expected)!
  const s = solvedValue(student)
  if (!s) return { verdict: 'incorrect' }
  const result = checkExpression(s.value, e.value, form)
  if (result.verdict === 'correct' && s.variable && e.variable && s.variable !== e.variable)
    return almost('wrong_variable', `Your value is right. Check the variable: this equation is solved for ${e.variable}.`)
  return result
}

// ---------------------------------------------------------------------------

function checkExpression(student: Node, expected: Node, form: MathForm): CheckResult {
  if (student.t === 'eq') return { verdict: 'incorrect' }
  if (equivalent(student, expected)) {
    return formProblem(student, expected, form) ?? { verdict: 'correct' }
  }
  if (wrongVariable(student, expected)) return almost('wrong_variable')
  if (signFlipped(student, expected)) return almost('sign_error')
  return { verdict: 'incorrect' }
}

export function checkMath(input: string, expectedLatex: string, form: MathForm = 'any'): CheckResult {
  let student: Node
  try {
    student = parseLatex(input)
  } catch (e) {
    if (e instanceof ParseError || e instanceof RangeError) return { verdict: 'invalid' }
    throw e
  }
  const expected = parseLatex(expectedLatex)
  try {
    if (expected.t === 'eq') return checkEquation(student, expected, form)
    return checkExpression(student, expected, form)
  } catch (e) {
    if (e instanceof RangeError) return { verdict: 'incorrect' }
    throw e
  }
}

function normaliseText(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!?]$/, '')
}

/** Checks any answer format. `input` is LaTeX, a choice index, or free text. */
export function checkAnswer(spec: AnswerSpec, input: string | number): CheckResult {
  switch (spec.kind) {
    case 'math':
      return checkMath(String(input), spec.latex, spec.form)
    case 'choice':
    case 'segment':
      return { verdict: Number(input) === spec.correctIndex ? 'correct' : 'incorrect' }
    case 'text': {
      const s = normaliseText(String(input))
      if (!s) return { verdict: 'invalid' }
      return { verdict: spec.accepted.some((a) => normaliseText(a) === s) ? 'correct' : 'incorrect' }
    }
  }
}
