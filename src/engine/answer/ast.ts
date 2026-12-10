import { ComputeEngine } from '@cortex-js/compute-engine'
import { Q, type Rational } from './rational'

/**
 * A small, form-preserving AST. We use the Compute Engine only to parse LaTeX
 * (non-canonical, so the student's written form is kept), then reason about the
 * tree ourselves so we can tell "equivalent but not simplified" apart from
 * "fully simplified".
 */
export type Node =
  | { t: 'num'; v: Rational; decimal: boolean }
  | { t: 'var'; name: string }
  | { t: 'add'; args: Node[] }
  | { t: 'neg'; arg: Node }
  | { t: 'mul'; args: Node[] }
  | { t: 'div'; num: Node; den: Node }
  | { t: 'pow'; base: Node; exp: Node }
  | { t: 'paren'; arg: Node }
  | { t: 'eq'; left: Node; right: Node }

let engine: ComputeEngine | null = null
function ce(): ComputeEngine {
  engine ??= new ComputeEngine()
  return engine
}

export class ParseError extends Error {}

/** Normalise MathLive/keyboard quirks before parsing. */
export function normaliseLatex(input: string): string {
  return input
    .replace(/−/g, '-')
    .replace(/\\placeholder\{\}/g, '')
    .replace(/\\left|\\right/g, '')
    .replace(/\\,|\\;|\\!|\\ /g, '')
    .replace(/\\times/g, '\\cdot ')
    .replace(/\*/g, '\\cdot ')
    .trim()
}

export function parseLatex(input: string): Node {
  const src = normaliseLatex(input)
  if (!src) throw new ParseError('empty')
  const json = ce().parse(src, { form: 'raw' }).json
  return fromJson(json)
}

function numberFromString(s: string): Node {
  const clean = s.replace(/\.\.\.$/, '')
  if (!/^-?\d+(\.\d+)?$/.test(clean)) throw new ParseError(`bad number ${s}`)
  return { t: 'num', v: Q.fromDecimalString(clean), decimal: clean.includes('.') }
}

// MathJSON is loosely typed; we validate as we walk.
function fromJson(j: unknown): Node {
  if (typeof j === 'number') {
    if (!Number.isFinite(j)) throw new ParseError('non-finite')
    return numberFromString(String(j))
  }
  if (typeof j === 'string') {
    if (/^[a-zA-Z]$/.test(j)) return { t: 'var', name: j }
    if (j === 'Half') return { t: 'num', v: Q.of(1, 2), decimal: false }
    throw new ParseError(`unsupported symbol ${j}`)
  }
  if (j && typeof j === 'object' && !Array.isArray(j)) {
    const o = j as Record<string, unknown>
    if (typeof o.num === 'string') return numberFromString(o.num)
    if (typeof o.sym === 'string') return fromJson(o.sym)
    throw new ParseError('unsupported object')
  }
  if (!Array.isArray(j) || j.length === 0) throw new ParseError('bad json')
  const [head, ...rest] = j as [string, ...unknown[]]
  const args = () => rest.map(fromJson)
  switch (head) {
    case 'Add':
      return { t: 'add', args: args() }
    case 'Subtract': {
      const [a, ...bs] = args()
      if (!a || bs.length === 0) throw new ParseError('subtract arity')
      return { t: 'add', args: [a, ...bs.map((b) => ({ t: 'neg', arg: b }) as Node)] }
    }
    case 'Negate': {
      const [a] = args()
      if (!a) throw new ParseError('negate arity')
      return { t: 'neg', arg: a }
    }
    case 'Multiply':
    case 'InvisibleOperator':
      return { t: 'mul', args: args() }
    case 'Divide':
    case 'Rational': {
      const [n, d] = args()
      if (!n || !d) throw new ParseError('divide arity')
      return { t: 'div', num: n, den: d }
    }
    case 'Power': {
      const [b, e] = args()
      if (!b || !e) throw new ParseError('power arity')
      return { t: 'pow', base: b, exp: e }
    }
    case 'Square': {
      const [b] = args()
      if (!b) throw new ParseError('square arity')
      return { t: 'pow', base: b, exp: { t: 'num', v: Q.int(2), decimal: false } }
    }
    case 'Delimiter': {
      const inner = rest[0]
      if (Array.isArray(inner) && inner[0] === 'Sequence') {
        if (inner.length !== 2) throw new ParseError('tuple')
        return { t: 'paren', arg: fromJson(inner[1]) }
      }
      return { t: 'paren', arg: fromJson(inner) }
    }
    case 'Equal': {
      const [l, r] = args()
      if (!l || !r) throw new ParseError('equal arity')
      return { t: 'eq', left: l, right: r }
    }
    case 'Sequence':
      if (rest.length === 1) return fromJson(rest[0])
      throw new ParseError('sequence')
    default:
      throw new ParseError(`unsupported ${head}`)
  }
}

export function variablesOf(n: Node, out = new Set<string>()): Set<string> {
  switch (n.t) {
    case 'var':
      out.add(n.name)
      break
    case 'num':
      break
    case 'add':
    case 'mul':
      n.args.forEach((a) => variablesOf(a, out))
      break
    case 'neg':
    case 'paren':
      variablesOf(n.arg, out)
      break
    case 'div':
      variablesOf(n.num, out)
      variablesOf(n.den, out)
      break
    case 'pow':
      variablesOf(n.base, out)
      variablesOf(n.exp, out)
      break
    case 'eq':
      variablesOf(n.left, out)
      variablesOf(n.right, out)
      break
  }
  return out
}

export function renameVars(n: Node, map: Record<string, string>): Node {
  const r = (x: Node) => renameVars(x, map)
  switch (n.t) {
    case 'var':
      return { t: 'var', name: map[n.name] ?? n.name }
    case 'num':
      return n
    case 'add':
      return { t: 'add', args: n.args.map(r) }
    case 'mul':
      return { t: 'mul', args: n.args.map(r) }
    case 'neg':
      return { t: 'neg', arg: r(n.arg) }
    case 'paren':
      return { t: 'paren', arg: r(n.arg) }
    case 'div':
      return { t: 'div', num: r(n.num), den: r(n.den) }
    case 'pow':
      return { t: 'pow', base: r(n.base), exp: r(n.exp) }
    case 'eq':
      return { t: 'eq', left: r(n.left), right: r(n.right) }
  }
}

export function containsNode(n: Node, pred: (x: Node) => boolean): boolean {
  if (pred(n)) return true
  switch (n.t) {
    case 'add':
    case 'mul':
      return n.args.some((a) => containsNode(a, pred))
    case 'neg':
    case 'paren':
      return containsNode(n.arg, pred)
    case 'div':
      return containsNode(n.num, pred) || containsNode(n.den, pred)
    case 'pow':
      return containsNode(n.base, pred) || containsNode(n.exp, pred)
    case 'eq':
      return containsNode(n.left, pred) || containsNode(n.right, pred)
    default:
      return false
  }
}
