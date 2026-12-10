import type { Question, Tier } from '../../domain/types'
import { coef, fracTex, linear, mathQ, rawFrac, type Rng } from './core'

/**
 * Foundation items: one step below the original "basic" tier, for students who
 * lost confidence in elementary math. Small numbers, one operation, a short
 * worked step. Wording stays plain and adult (no "cookies for kids" framing).
 * The registry serves these as the new "basic"; see DIFFICULTY in config.
 */
type Foundation = (tier: Tier, rng: Rng) => Question

export const FOUNDATION: Record<string, Foundation> = {
  'mul-whole': (tier, rng) => {
    const a = rng.int(2, 5)
    const b = rng.int(2, 9)
    return mathQ('mul-whole', tier, `Multiply: $${a}\\times${b}$`, String(a * b), [`${b} groups of ${a}: count by ${a}s ${b} times.`, `$${a}\\times${b}=${a * b}$`], {
      format: 'numeric',
      mistakes: [{ latex: String(a + b), tag: 'other' }],
    })
  },
  'mul-decimal': (tier, rng) => {
    const a = rng.int(1, 4)
    const b = rng.int(2, 3)
    const ans = String((a * b) / 10)
    return mathQ(
      'mul-decimal',
      tier,
      `Multiply: $0.${a}\\times${b}$`,
      ans,
      [`Ignore the point: $${a}\\times${b}=${a * b}$`, `$0.${a}$ has one decimal place, so the answer does too: $${ans}$`],
      { format: 'numeric', mistakes: [{ latex: String(a * b), tag: 'decimal_place' }] },
    )
  },
  'frac-simplify': (tier, rng) => {
    const d = rng.pick([3, 4, 5])
    const n = rng.int(1, d - 1)
    const N = n * 2
    const D = d * 2
    return mathQ(
      'frac-simplify',
      tier,
      `Write in simplest form: $\\frac{${N}}{${D}}$`,
      fracTex(N, D),
      [`Both ${N} and ${D} are even, so divide each by 2.`, `$\\frac{${N}\\div2}{${D}\\div2}=${fracTex(N, D)}$`],
      { form: 'simplified', hint: 'Both numbers are even. Divide each by 2.' },
    )
  },
  'frac-addsub': (tier, rng) => {
    const b = rng.int(4, 9)
    const a = rng.int(1, b - 2)
    const c = rng.int(1, b - 1 - a)
    const sum = a + c
    return mathQ(
      'frac-addsub',
      tier,
      `Add: $${rawFrac(a, b)}+${rawFrac(c, b)}$`,
      fracTex(sum, b),
      [`Same bottom number, so add only the tops: $${a}+${c}=${sum}$`, `$${rawFrac(sum, b)}${fracTex(sum, b) !== rawFrac(sum, b) ? `=${fracTex(sum, b)}` : ''}$`],
      { form: 'simplified', mistakes: [{ latex: fracTex(sum, 2 * b), tag: 'add_denominators' }] },
    )
  },
  'frac-muldiv': (tier, rng) => {
    const b = rng.int(2, 5)
    const d = rng.int(2, 5)
    return mathQ(
      'frac-muldiv',
      tier,
      `Multiply: $${rawFrac(1, b)}\\times${rawFrac(1, d)}$`,
      fracTex(1, b * d),
      [`Tops: $1\\times1=1$. Bottoms: $${b}\\times${d}=${b * d}$`, `$${rawFrac(1, b * d)}$`],
      { form: 'simplified', mistakes: [{ latex: fracTex(2, b + d), tag: 'other' }] },
    )
  },
  'neg-addsub': (tier, rng) => {
    const a = rng.int(1, 6)
    const b = rng.int(a + 1, 9)
    return mathQ('neg-addsub', tier, `Find: $${a}-${b}$`, String(a - b), [`Start at ${a} and move ${b} left on the number line.`, `You pass zero and land on $${a - b}$`], {
      format: 'numeric',
      mistakes: [{ latex: String(b - a), tag: 'sign_error' }],
    })
  },
  'neg-muldiv': (tier, rng) => {
    const a = rng.int(2, 5)
    const b = rng.int(2, 5)
    return mathQ('neg-muldiv', tier, `Find: $(-${a})\\times${b}$`, String(-a * b), [`$${a}\\times${b}=${a * b}$`, 'One negative sign, so the answer is negative.', `$${-a * b}$`], {
      format: 'numeric',
      mistakes: [{ latex: String(a * b), tag: 'sign_rule_product' }],
    })
  },
  'simp-like': (tier, rng) => {
    const a = rng.int(2, 5)
    return mathQ('simp-like', tier, `Simplify: $x+${coef(a, 'x')}$`, coef(a + 1, 'x'), [`$x$ means $1x$.`, `$1x+${a}x=${coef(a + 1, 'x')}$`], {
      form: 'simplified',
      mistakes: [{ latex: coef(a, 'x^2'), tag: 'combine_unlike' }],
    })
  },
  'simp-distribute': (tier, rng) => {
    const a = rng.int(2, 3)
    const b = rng.int(1, 5)
    const ans = linear(a, a * b)
    return mathQ('simp-distribute', tier, `Expand: $${a}(x+${b})$`, ans, [`Multiply ${a} by each term inside: $${a}\\cdot x=${coef(a, 'x')}$ and $${a}\\cdot${b}=${a * b}$`, `$${ans}$`], {
      form: 'simplified',
      mistakes: [{ latex: linear(a, b), tag: 'partial_distribution' }],
    })
  },
  'fact-gcf': (tier, rng) => {
    const b = rng.int(1, 5)
    const ans = `2(${linear(1, b)})`
    return mathQ('fact-gcf', tier, `Factor out 2: $${linear(2, 2 * b)}$`, ans, [`Both terms are even, so 2 comes out.`, `$2x\\div2=x$ and $${2 * b}\\div2=${b}$`, `$${ans}$`], {
      form: 'factored',
    })
  },
  'fact-trinomial': (tier, rng) => {
    const r = rng.int(1, 3)
    const s = rng.int(1, 3)
    const expr = `x^2+${coef(r + s, 'x')}+${r * s}`
    const ans = `(x+${r})(x+${s})`
    return mathQ(
      'fact-trinomial',
      tier,
      `Factor: $${expr}$`,
      ans,
      [`Find two numbers that multiply to ${r * s} and add to ${r + s}: ${r} and ${s}.`, `$${ans}$`],
      { form: 'factored', hint: `Which two small numbers multiply to ${r * s}?` },
    )
  },
  'eq-one-step': (tier, rng) => {
    const x = rng.int(1, 9)
    const a = rng.int(1, 9)
    return mathQ('eq-one-step', tier, `Solve for $x$: $x+${a}=${x + a}$`, `x=${x}`, [`Undo $+${a}$ by subtracting ${a} from both sides.`, `$x=${x + a}-${a}=${x}$`], {
      mistakes: [{ latex: `x=${x + 2 * a}`, tag: 'inverse_operation' }],
    })
  },
  'eq-two-step': (tier, rng) => {
    const x = rng.int(1, 6)
    const a = 2
    const b = rng.int(1, 5)
    return mathQ(
      'eq-two-step',
      tier,
      `Solve for $x$: $2x+${b}=${a * x + b}$`,
      `x=${x}`,
      [`Subtract ${b} from both sides: $2x=${a * x}$`, `Divide both sides by 2: $x=${x}$`],
      { mistakes: [{ latex: `x=${(a * x + b) / 2 - b}`, tag: 'inverse_operation' }] },
    )
  },
  'words-notation': (tier, rng) => {
    const n = rng.int(2, 9)
    const pick = rng.pick([
      { phrase: `a number plus ${n}`, tex: `x+${n}` },
      { phrase: `${n} times a number`, tex: `${n}x` },
      { phrase: `a number minus ${n}`, tex: `x-${n}` },
    ])
    return mathQ('words-notation', tier, `Write as an expression (use $x$): "${pick.phrase}"`, pick.tex, [`"${pick.phrase}" → $${pick.tex}$`], {
      hint: 'Use x for "a number".',
    })
  },
}
