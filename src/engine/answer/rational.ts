/** Exact rational arithmetic (numbers here stay small: school-level problems). */
export interface Rational {
  n: number
  d: number
}

export function gcd(a: number, b: number): number {
  a = Math.abs(a)
  b = Math.abs(b)
  while (b) [a, b] = [b, a % b]
  return a || 1
}

function make(n: number, d: number): Rational {
  if (d === 0) throw new RangeError('division by zero')
  if (d < 0) {
    n = -n
    d = -d
  }
  const g = gcd(n, d)
  return { n: n / g, d: d / g }
}

export const Q = {
  of: make,
  int: (n: number): Rational => ({ n, d: 1 }),
  zero: { n: 0, d: 1 } as Rational,
  one: { n: 1, d: 1 } as Rational,
  fromDecimalString(s: string): Rational {
    const neg = s.startsWith('-')
    const [whole, frac = ''] = s.replace('-', '').split('.')
    const d = 10 ** frac.length
    const n = Number(whole) * d + (frac ? Number(frac) : 0)
    return make(neg ? -n : n, d)
  },
  add: (a: Rational, b: Rational) => make(a.n * b.d + b.n * a.d, a.d * b.d),
  sub: (a: Rational, b: Rational) => make(a.n * b.d - b.n * a.d, a.d * b.d),
  mul: (a: Rational, b: Rational) => make(a.n * b.n, a.d * b.d),
  div: (a: Rational, b: Rational) => make(a.n * b.d, a.d * b.n),
  neg: (a: Rational): Rational => ({ n: -a.n, d: a.d }),
  eq: (a: Rational, b: Rational) => a.n === b.n && a.d === b.d,
  isZero: (a: Rational) => a.n === 0,
  isInt: (a: Rational) => a.d === 1,
  pow(a: Rational, k: number): Rational {
    let r = Q.one
    for (let i = 0; i < k; i++) r = Q.mul(r, a)
    return r
  },
  toNumber: (a: Rational) => a.n / a.d,
}
