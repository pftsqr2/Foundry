import type { Node } from './ast'
import { Q, gcd, type Rational } from './rational'

/** Multivariate polynomial with rational coefficients: monomial key -> coefficient. */
export type Poly = Map<string, Rational>

/** Monomial key, e.g. "x^2*y^1"; "" is the constant term. */
function key(powers: Record<string, number>): string {
  return Object.keys(powers)
    .filter((v) => powers[v] !== 0)
    .sort()
    .map((v) => `${v}^${powers[v]}`)
    .join('*')
}

function parseKey(k: string): Record<string, number> {
  const out: Record<string, number> = {}
  if (!k) return out
  for (const part of k.split('*')) {
    const [v, p] = part.split('^')
    out[v] = Number(p)
  }
  return out
}

function clean(p: Poly): Poly {
  for (const [k, c] of p) if (Q.isZero(c)) p.delete(k)
  return p
}

export const P = {
  const(c: Rational): Poly {
    return clean(new Map([['', c]]))
  },
  variable(name: string): Poly {
    return new Map([[key({ [name]: 1 }), Q.one]])
  },
  add(a: Poly, b: Poly): Poly {
    const r = new Map(a)
    for (const [k, c] of b) r.set(k, Q.add(r.get(k) ?? Q.zero, c))
    return clean(r)
  },
  neg(a: Poly): Poly {
    const r: Poly = new Map()
    for (const [k, c] of a) r.set(k, Q.neg(c))
    return r
  },
  mul(a: Poly, b: Poly): Poly {
    const r: Poly = new Map()
    for (const [ka, ca] of a)
      for (const [kb, cb] of b) {
        const pa = parseKey(ka)
        const pb = parseKey(kb)
        for (const v in pb) pa[v] = (pa[v] ?? 0) + pb[v]
        const k = key(pa)
        r.set(k, Q.add(r.get(k) ?? Q.zero, Q.mul(ca, cb)))
      }
    return clean(r)
  },
  equal(a: Poly, b: Poly): boolean {
    if (a.size !== b.size) return false
    for (const [k, c] of a) {
      const o = b.get(k)
      if (!o || !Q.eq(o, c)) return false
    }
    return true
  },
  isConstant(a: Poly): boolean {
    return a.size === 0 || (a.size === 1 && a.has(''))
  },
  constantValue(a: Poly): Rational | null {
    if (a.size === 0) return Q.zero
    if (a.size === 1 && a.has('')) return a.get('')!
    return null
  },
  /** gcd of integer coefficients (1 when any coefficient is fractional). */
  content(a: Poly): number {
    let g = 0
    for (const c of a.values()) {
      if (!Q.isInt(c)) return 1
      g = gcd(g, c.n)
    }
    return g || 1
  },
  degree(a: Poly): number {
    let d = 0
    for (const k of a.keys()) {
      const p = parseKey(k)
      d = Math.max(d, Object.values(p).reduce((s, x) => s + x, 0))
    }
    return d
  },
}

/** Convert an AST to a polynomial; returns null when it is not a polynomial. */
export function toPoly(n: Node): Poly | null {
  switch (n.t) {
    case 'num':
      return P.const(n.v)
    case 'var':
      return P.variable(n.name)
    case 'paren':
      return toPoly(n.arg)
    case 'neg': {
      const a = toPoly(n.arg)
      return a && P.neg(a)
    }
    case 'add': {
      let acc: Poly = new Map()
      for (const a of n.args) {
        const p = toPoly(a)
        if (!p) return null
        acc = P.add(acc, p)
      }
      return acc
    }
    case 'mul': {
      let acc = P.const(Q.one)
      for (const a of n.args) {
        const p = toPoly(a)
        if (!p) return null
        acc = P.mul(acc, p)
      }
      return acc
    }
    case 'div': {
      const num = toPoly(n.num)
      const den = toPoly(n.den)
      if (!num || !den) return null
      const c = P.constantValue(den)
      if (!c || Q.isZero(c)) return null
      return P.mul(num, P.const(Q.div(Q.one, c)))
    }
    case 'pow': {
      const base = toPoly(n.base)
      const e = toPoly(n.exp)
      const ev = e && P.constantValue(e)
      if (!base || !ev || !Q.isInt(ev) || ev.n < 0 || ev.n > 12) return null
      let acc = P.const(Q.one)
      for (let i = 0; i < ev.n; i++) acc = P.mul(acc, base)
      return acc
    }
    case 'eq':
      return null
  }
}

/** Numeric evaluation (fallback for non-polynomial expressions). */
export function evaluate(n: Node, env: Record<string, number>): number {
  switch (n.t) {
    case 'num':
      return Q.toNumber(n.v)
    case 'var':
      return env[n.name] ?? NaN
    case 'paren':
      return evaluate(n.arg, env)
    case 'neg':
      return -evaluate(n.arg, env)
    case 'add':
      return n.args.reduce((s, a) => s + evaluate(a, env), 0)
    case 'mul':
      return n.args.reduce((s, a) => s * evaluate(a, env), 1)
    case 'div':
      return evaluate(n.num, env) / evaluate(n.den, env)
    case 'pow':
      return evaluate(n.base, env) ** evaluate(n.exp, env)
    case 'eq':
      return NaN
  }
}
