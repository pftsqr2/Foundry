import { EXPLAIN_ITEMS } from '../../content/explain'
import type { Question, Tier } from '../../domain/types'
import {
  choiceQ,
  coef,
  dec,
  fracTex,
  gcd,
  joinTerms,
  linear,
  mathQ,
  nonZero,
  p,
  rawFrac,
  type ChoiceItem,
  type QuestionSource,
  type Rng,
} from './core'

type Gen = (tier: Tier, rng: Rng) => Question

const ALL: Tier[] = ['basic', 'standard', 'advanced', 'conceptual']

function source(skillId: string, gen: Gen): QuestionSource {
  return { skillId, subject: 'math', tiers: ALL, next: gen }
}

/** Conceptual items: example/non-example and "why" questions, half of them "explain it to a 5-year-old". */
function conceptual(skillId: string, items: ChoiceItem[]) {
  return (rng: Rng) => {
    const explain = EXPLAIN_ITEMS[skillId]
    if (explain && rng.next() < 0.5) return choiceQ(skillId, 'conceptual', explain, rng, 'explain')
    return choiceQ(skillId, 'conceptual', rng.pick(items), rng)
  }
}

export function explainQuestion(skillId: string, rng: Rng): Question | null {
  const item = EXPLAIN_ITEMS[skillId]
  return item ? choiceQ(skillId, 'conceptual', item, rng, 'explain') : null
}

/** Short real-life wording is mixed in with symbol-only problems (kept to one sentence for ELL readers). */
const WORDY = 0.3

// ---------------------------------------------------------------- Multiplication

const mulWholeConcept = conceptual('mul-whole', [
  {
    prompt: 'Which expression shows a correct way to break apart $6\\times34$?',
    correct: '$6\\times30+6\\times4$',
    wrong: ['$6\\times30+4$', '$6+30\\times4$', '$6\\times3+6\\times4$'],
    explain: ['$34=30+4$, so multiply each part by 6 and add: $6\\times30+6\\times4=180+24=204$.'],
  },
  {
    prompt: 'Why is $7\\times8$ equal to $8\\times7$?',
    correct: 'Multiplication is commutative: order does not change the product.',
    wrong: ['Because both numbers are odd.', 'Because 7 and 8 are close together.', 'It is only true for small numbers.'],
    explain: ['7 rows of 8 and 8 rows of 7 are the same rectangle turned sideways, so the products match.'],
  },
  {
    prompt: 'Which is a non-example of a correct product?',
    correct: '$12\\times5=50$',
    wrong: ['$12\\times5=60$', '$5\\times12=60$', '$10\\times5+2\\times5=60$'],
    explain: ['$12\\times5=60$. Writing 50 drops the $2\\times5$ part.'],
  },
])

const mulWhole = source('mul-whole', (tier, rng) => {
  const id = 'mul-whole'
  if (tier === 'conceptual') return mulWholeConcept(rng)
  if (tier === 'basic') {
    const a = rng.int(3, 12)
    const b = rng.int(3, 12)
    return mathQ(id, tier, `Multiply: $${a}\\times${b}$`, String(a * b), [`$${a}\\times${b}=${a * b}$`], {
      format: 'numeric',
    })
  }
  if (tier === 'standard') {
    const a = rng.int(13, 98)
    const b = rng.int(3, 9)
    const t = Math.floor(a / 10) * 10
    const o = a % 10
    return mathQ(
      id,
      tier,
      rng.next() < WORDY ? `A theater has ${b} rows with ${a} seats in each row. How many seats are there?` : `Multiply: $${a}\\times${b}$`,
      String(a * b),
      [`Break apart: $${a}=${t}+${o}$`, `$${t}\\times${b}=${t * b}$ and $${o}\\times${b}=${o * b}$`, `Add: $${t * b}+${o * b}=${a * b}$`],
      { format: 'numeric', mistakes: [{ latex: String(t * b + o), tag: 'partial_product' }] },
    )
  }
  const a = rng.int(12, 49)
  const b = rng.int(12, 49)
  const t = Math.floor(b / 10) * 10
  const o = b % 10
  return mathQ(
    id,
    tier,
    `Multiply: $${a}\\times${b}$`,
    String(a * b),
    [`Break apart: $${b}=${t}+${o}$`, `$${a}\\times${t}=${a * t}$ and $${a}\\times${o}=${a * o}$`, `Add: $${a * t}+${a * o}=${a * b}$`],
    { format: 'numeric', mistakes: [{ latex: String(a * t + o), tag: 'partial_product' }] },
  )
})

const mulDecConcept = conceptual('mul-decimal', [
  {
    prompt: 'Why does $0.4\\times0.2$ have two decimal places in its answer?',
    correct: 'Each factor has one decimal place, so the product has 1 + 1 = 2.',
    wrong: ['Because 0.4 is bigger than 0.2.', 'You always use two decimal places.', 'Because 4 × 2 = 8 is a single digit.'],
    explain: ['$0.4=\\frac{4}{10}$ and $0.2=\\frac{2}{10}$, so the product is $\\frac{8}{100}=0.08$.'],
  },
  {
    prompt: 'Multiplying a positive number by $0.5$ always gives...',
    correct: 'half of the number',
    wrong: ['a bigger number', 'the same number', 'a number with 5 decimal places'],
    explain: ['$0.5=\\frac{1}{2}$, so multiplying by 0.5 means taking half.'],
  },
])

const mulDecimal = source('mul-decimal', (tier, rng) => {
  const id = 'mul-decimal'
  if (tier === 'conceptual') return mulDecConcept(rng)
  let a: number, b: number, aStr: string, bStr: string
  if (tier === 'basic') {
    a = rng.int(1, 9) / 10
    b = rng.int(2, 9)
  } else if (tier === 'standard') {
    a = rng.int(11, 99) / 10
    b = rng.int(2, 9)
  } else {
    a = rng.int(11, 59) / 10
    b = rng.int(11, 59) / 10
  }
  aStr = dec(a)
  bStr = dec(b)
  const places = (aStr.split('.')[1]?.length ?? 0) + (bStr.split('.')[1]?.length ?? 0)
  const whole = Math.round(a * 10 ** (aStr.split('.')[1]?.length ?? 0)) * Math.round(b * 10 ** (bStr.split('.')[1]?.length ?? 0))
  const ans = dec(a * b)
  const wordy = tier === 'standard' && rng.next() < WORDY
  return mathQ(
    id,
    tier,
    wordy ? `One snack costs ${aStr} dollars. How many dollars do ${bStr} snacks cost?` : `Multiply: $${aStr}\\times${bStr}$`,
    ans,
    [
      `Ignore the decimal points: $${aStr.replace('.', '')}\\times${bStr.replace('.', '')}=${whole}$`,
      `Count decimal places in the factors: ${places}`,
      `Place the point: $${ans}$`,
    ],
    { format: 'numeric', mistakes: [{ latex: dec(a * b * 10), tag: 'decimal_place' }, { latex: dec((a * b) / 10, 6), tag: 'decimal_place' }] },
  )
})

// ---------------------------------------------------------------- Fractions

const fracSimplifyConcept = conceptual('frac-simplify', [
  {
    prompt: 'Which fraction is in simplest form?',
    correct: '$\\frac{5}{12}$',
    wrong: ['$\\frac{6}{9}$', '$\\frac{10}{12}$', '$\\frac{4}{8}$'],
    explain: ['5 and 12 share no factor other than 1. The others can all be divided by a common factor.'],
  },
  {
    prompt: 'Why is $\\frac{6}{8}$ equal to $\\frac{3}{4}$?',
    correct: 'Dividing top and bottom by the same number (2) keeps the value the same.',
    wrong: ['Because 6 − 3 = 3 and 8 − 4 = 4.', 'Because both are less than 1.', 'They are not equal.'],
    explain: ['$\\frac{6}{8}=\\frac{6\\div2}{8\\div2}=\\frac{3}{4}$. Dividing by $\\frac{2}{2}=1$ does not change the value.'],
  },
])

const fracSimplify = source('frac-simplify', (tier, rng) => {
  const id = 'frac-simplify'
  if (tier === 'conceptual') return fracSimplifyConcept(rng)
  let n: number, d: number, k: number
  do {
    d = rng.int(2, tier === 'basic' ? 6 : 12)
    n = rng.int(1, d - 1)
  } while (gcd(n, d) !== 1)
  k = tier === 'basic' ? rng.int(2, 3) : tier === 'standard' ? rng.int(2, 6) : rng.pick([6, 8, 9, 12])
  const N = n * k
  const D = d * k
  return mathQ(
    id,
    tier,
    `Write in simplest form: $\\frac{${N}}{${D}}$`,
    fracTex(N, D),
    [`The greatest common factor of ${N} and ${D} is ${k}.`, `$\\frac{${N}\\div${k}}{${D}\\div${k}}=${fracTex(N, D)}$`],
    { form: 'simplified', hint: 'Divide the top and bottom by their greatest common factor.' },
  )
})

const fracAddConcept = conceptual('frac-addsub', [
  {
    prompt: 'Which is a non-example (a mistake) when adding fractions?',
    correct: '$\\frac{1}{2}+\\frac{1}{3}=\\frac{2}{5}$',
    wrong: ['$\\frac{1}{2}+\\frac{1}{3}=\\frac{5}{6}$', '$\\frac{1}{4}+\\frac{2}{4}=\\frac{3}{4}$', '$\\frac{2}{3}-\\frac{1}{3}=\\frac{1}{3}$'],
    explain: ['Adding the denominators is the mistake. Use a common denominator: $\\frac{3}{6}+\\frac{2}{6}=\\frac{5}{6}$.'],
  },
  {
    prompt: 'Why do we need a common denominator to add fractions?',
    correct: 'So both fractions count the same size pieces.',
    wrong: ['Because the answer must be a whole number.', 'To make the numerators equal.', 'We do not; just add tops and bottoms.'],
    explain: ['Thirds and halves are different-sized pieces. Rewrite both as sixths so the pieces match.'],
  },
])

const fracAddSub = source('frac-addsub', (tier, rng) => {
  const id = 'frac-addsub'
  if (tier === 'conceptual') return fracAddConcept(rng)
  let a: number, b: number, c: number, d: number, op: '+' | '-'
  if (tier === 'basic') {
    b = d = rng.int(3, 12)
    a = rng.int(1, b - 1)
    c = rng.int(1, b - 1)
    op = a > c && rng.next() < 0.5 ? '-' : '+'
  } else if (tier === 'standard') {
    b = rng.int(2, 6)
    d = b * rng.int(2, 3)
    a = rng.int(1, b - 1)
    c = rng.int(1, d - 1)
    op = rng.pick(['+', '-'] as const)
  } else {
    const pairs = [
      [3, 4],
      [4, 6],
      [5, 3],
      [6, 8],
      [10, 4],
      [9, 6],
    ]
    ;[b, d] = rng.pick(pairs)
    a = rng.int(1, b - 1)
    c = rng.int(1, d - 1)
    op = rng.pick(['+', '-'] as const)
  }
  const l = (b * d) / gcd(b, d)
  const A = a * (l / b)
  const C = c * (l / d)
  const num = op === '+' ? A + C : A - C
  const ans = fracTex(num, l)
  const steps = [
    b === d ? `Same denominator (${b}): keep it.` : `Common denominator: ${l}. $${rawFrac(a, b)}=${rawFrac(A, l)}$, $${rawFrac(c, d)}=${rawFrac(C, l)}$`,
    `$${rawFrac(A, l)}${op}${rawFrac(C, l)}=${rawFrac(num, l)}$`,
  ]
  if (ans !== rawFrac(num, l)) steps.push(`Simplify: $${ans}$`)
  const wordy = tier === 'basic' && op === '+' && rng.next() < WORDY
  const prompt = wordy
    ? `You ate $${rawFrac(a, b)}$ of a pizza and a friend ate $${rawFrac(c, d)}$. What fraction of the pizza was eaten? Simplify.`
    : `Find and simplify: $${rawFrac(a, b)}${op}${rawFrac(c, d)}$`
  return mathQ(id, tier, prompt, ans, steps, {
    form: 'simplified',
    mistakes: [{ latex: fracTex(op === '+' ? a + c : a - c, b + d), tag: 'add_denominators' }],
  })
})

const fracMulConcept = conceptual('frac-muldiv', [
  {
    prompt: 'Why does dividing by $\\frac{1}{2}$ double a number?',
    correct: 'It asks how many halves fit in the number, and two halves fit in every 1.',
    wrong: ['Because dividing always makes numbers bigger.', 'Because 1 ÷ 2 = 2.', 'It does not; it halves the number.'],
    explain: ['$6\\div\\frac{1}{2}$ asks "how many halves in 6?" There are 12, which is $6\\times2$.'],
  },
  {
    prompt: 'Which is the correct first step for $\\frac{2}{3}\\div\\frac{4}{5}$?',
    correct: '$\\frac{2}{3}\\times\\frac{5}{4}$',
    wrong: ['$\\frac{3}{2}\\times\\frac{4}{5}$', '$\\frac{2}{3}\\times\\frac{4}{5}$', '$\\frac{2\\div4}{3\\div5}$ then stop'],
    explain: ['Keep the first fraction, change ÷ to ×, and flip the second fraction (use its reciprocal).'],
  },
])

const fracMulDiv = source('frac-muldiv', (tier, rng) => {
  const id = 'frac-muldiv'
  if (tier === 'conceptual') return fracMulConcept(rng)
  const a = rng.int(1, 7)
  const b = rng.int(a + 1, 9)
  const c = rng.int(1, 7)
  const d = rng.int(c + 1, 9)
  const divide = tier === 'standard' || (tier === 'advanced' && rng.next() < 0.5)
  if (!divide) {
    const big = tier === 'advanced' ? rng.int(2, 4) : 1
    const A = a * big
    const D = d * big
    const ans = fracTex(A * c, b * D)
    return mathQ(
      id,
      tier,
      `Multiply and simplify: $${rawFrac(A, b)}\\times${rawFrac(c, D)}$`,
      ans,
      [`Multiply tops and bottoms: $\\frac{${A}\\times${c}}{${b}\\times${D}}=${rawFrac(A * c, b * D)}$`, `Simplify: $${ans}$`],
      { form: 'simplified' },
    )
  }
  const ans = fracTex(a * d, b * c)
  return mathQ(
    id,
    tier,
    `Divide and simplify: $${rawFrac(a, b)}\\div${rawFrac(c, d)}$`,
    ans,
    [`Multiply by the reciprocal: $${rawFrac(a, b)}\\times${rawFrac(d, c)}$`, `$=${rawFrac(a * d, b * c)}$`, `Simplify: $${ans}$`],
    { form: 'simplified', mistakes: [{ latex: fracTex(b * c, a * d), tag: 'reciprocal_wrong' }, { latex: fracTex(a * c, b * d), tag: 'reciprocal_wrong' }] },
  )
})

// ---------------------------------------------------------------- Negative numbers

const negAddConcept = conceptual('neg-addsub', [
  {
    prompt: 'Why is $5-(-3)$ equal to $5+3$?',
    correct: 'Subtracting a negative is the same as adding its opposite.',
    wrong: ['Two minus signs always make a minus.', 'Because 5 is bigger than 3.', 'It is not; it equals 2.'],
    explain: ['Taking away a debt of 3 leaves you 3 better off: $5-(-3)=5+3=8$.'],
  },
  {
    prompt: 'On a number line, $-4+6$ means...',
    correct: 'start at −4 and move 6 to the right',
    wrong: ['start at 4 and move 6 to the left', 'start at −4 and move 6 to the left', 'start at 6 and move 4 to the left'],
    explain: ['Adding a positive moves right. From −4, six steps right lands on 2.'],
  },
])

const negAddSub = source('neg-addsub', (tier, rng) => {
  const id = 'neg-addsub'
  if (tier === 'conceptual') return negAddConcept(rng)
  if (tier === 'basic') {
    const a = -rng.int(1, 12)
    const b = rng.int(1, 12)
    const prompt = rng.next() < WORDY ? `At 6 a.m. it was $${a}$°C. By noon it was ${b}° warmer. What was the temperature at noon?` : `Find: $${a}+${b}$`
    return mathQ(id, tier, prompt, String(a + b), [`Start at ${a}, move ${b} right: $${a + b}$`], { format: 'numeric' })
  }
  if (tier === 'standard') {
    const a = nonZero(rng, -15, 15)
    const b = -rng.int(1, 15)
    return mathQ(
      id,
      tier,
      `Find: $${a}-${p(b)}$`,
      String(a - b),
      [`Subtracting a negative means adding: $${a}-${p(b)}=${a}+${-b}$`, `$=${a - b}$`],
      { format: 'numeric', mistakes: [{ latex: String(a + b), tag: 'subtract_negative' }] },
    )
  }
  const a = nonZero(rng, -20, 20)
  const b = nonZero(rng, -20, 20)
  const c = nonZero(rng, -20, 20)
  return mathQ(
    id,
    tier,
    `Find: $${a}-${p(b)}+${p(c)}$`,
    String(a - b + c),
    [`Rewrite as addition: $${a}+${p(-b)}+${p(c)}$`, `Left to right: $${a - b}+${p(c)}=${a - b + c}$`],
    { format: 'numeric' },
  )
})

const negMulConcept = conceptual('neg-muldiv', [
  {
    prompt: 'Which statement is true?',
    correct: 'A negative times a negative is positive.',
    wrong: ['A negative times a negative is negative.', 'A negative times a positive is positive.', 'The sign depends on which number is bigger.'],
    explain: ['Same signs give a positive product; different signs give a negative product.'],
  },
  {
    prompt: 'Why is $(-2)^3$ negative but $(-2)^2$ positive?',
    correct: 'An odd number of negative factors gives a negative product.',
    wrong: ['Because 3 is bigger than 2.', 'Exponents always make numbers negative.', 'Because the base is even.'],
    explain: ['$(-2)(-2)=4$, then $4\\times(-2)=-8$. Each extra negative factor flips the sign.'],
  },
])

const negMulDiv = source('neg-muldiv', (tier, rng) => {
  const id = 'neg-muldiv'
  if (tier === 'conceptual') return negMulConcept(rng)
  if (tier === 'basic') {
    const a = -rng.int(2, 12)
    const b = rng.int(2, 12)
    const [x, y] = rng.next() < 0.5 ? [a, b] : [b, a]
    return mathQ(id, tier, `Find: $${p(x)}\\times${p(y)}$`, String(x * y), ['Different signs give a negative product.', `$${x * y}$`], {
      format: 'numeric',
    })
  }
  if (tier === 'standard') {
    const a = -rng.int(2, 12)
    const b = -rng.int(2, 12)
    if (rng.next() < 0.5) {
      return mathQ(id, tier, `Find: $${p(a * b)}\\div${p(b)}$`, String(a), [`Different signs give a negative quotient: $${a * b}\\div${p(b)}=${a}$`], {
        format: 'numeric',
      })
    }
    return mathQ(id, tier, `Find: $${p(a)}\\times${p(b)}$`, String(a * b), ['Same signs give a positive product.', `$${a * b}$`], {
      format: 'numeric',
    })
  }
  const a = nonZero(rng, -6, 6)
  const b = nonZero(rng, -6, 6)
  const c = nonZero(rng, -6, 6)
  const negatives = [a, b, c].filter((x) => x < 0).length
  return mathQ(
    id,
    tier,
    `Find: $${p(a)}\\times${p(b)}\\times${p(c)}$`,
    String(a * b * c),
    [`Count the negative factors: ${negatives} (${negatives % 2 ? 'odd → negative' : 'even → positive'})`, `$${Math.abs(a * b * c)}$ with that sign: $${a * b * c}$`],
    { format: 'numeric' },
  )
})

// ---------------------------------------------------------------- Simplifying expressions

const likeConcept = conceptual('simp-like', [
  {
    prompt: 'Which pair are like terms?',
    correct: '$4x$ and $-7x$',
    wrong: ['$4x$ and $4x^2$', '$3x$ and $3y$', '$5$ and $5x$'],
    explain: ['Like terms have the same variable raised to the same power. Only the coefficients differ.'],
  },
  {
    prompt: 'Why can $3x+5x$ be written as $8x$?',
    correct: 'Both terms count x’s: 3 of them plus 5 of them is 8 of them.',
    wrong: ['Because 3 + 5 = 8 and x + x = x.', 'Because you multiply the coefficients.', 'Any two terms can be combined.'],
    explain: ['$3x+5x=(3+5)x=8x$ by the distributive property.'],
  },
  {
    prompt: 'Which is NOT fully simplified?',
    correct: '$2x+3+x$',
    wrong: ['$3x+3$', '$x^2+3x$', '$5-2y$'],
    explain: ['$2x$ and $x$ are like terms, so $2x+3+x=3x+3$.'],
  },
])

const simpLike = source('simp-like', (tier, rng) => {
  const id = 'simp-like'
  if (tier === 'conceptual') return likeConcept(rng)
  const v = rng.pick(['x', 'x', 'y', 'n'])
  if (tier === 'basic') {
    const a = rng.int(1, 9)
    const b = rng.int(1, 9)
    return mathQ(
      id,
      tier,
      `Simplify: $${coef(a, v)}+${coef(b, v)}$`,
      coef(a + b, v),
      [`Add the coefficients: $(${a}+${b})${v}=${coef(a + b, v)}$`],
      { form: 'simplified' },
    )
  }
  if (tier === 'standard') {
    const a = nonZero(rng, -9, 9)
    const b = nonZero(rng, -9, 9)
    let c = nonZero(rng, -9, 9)
    if (a + c === 0) c += 1
    const d = nonZero(rng, -9, 9)
    const ans = linear(a + c, b + d, v)
    return mathQ(
      id,
      tier,
      `Simplify: $${joinTerms([coef(a, v), String(b), coef(c, v), String(d)])}$`,
      ans,
      [`Group like terms: $(${joinTerms([coef(a, v), coef(c, v)])})+(${joinTerms([String(b), String(d)])})$`, `$=${ans}$`],
      { form: 'simplified', mistakes: a + b + c + d !== 0 ? [{ latex: coef(a + b + c + d, v), tag: 'combine_unlike' }] : [] },
    )
  }
  const a = nonZero(rng, -6, 6)
  const b = nonZero(rng, -9, 9)
  const c = nonZero(rng, -6, 6)
  let d = nonZero(rng, -9, 9)
  if (b + d === 0) d += 2
  const e = nonZero(rng, -9, 9)
  const sq = `${v}^2`
  const ans = joinTerms([a + c === 0 ? '' : coef(a + c, sq), coef(b + d, v), String(e)])
  return mathQ(
    id,
    tier,
    `Simplify: $${joinTerms([coef(a, sq), coef(b, v), String(e), coef(c, sq), coef(d, v)])}$`,
    ans,
    [`$${sq}$ terms: $${a}+${p(c)}=${a + c}$`, `$${v}$ terms: $${b}+${p(d)}=${b + d}$`, `Result: $${ans}$`],
    { form: 'simplified' },
  )
})

const distConcept = conceptual('simp-distribute', [
  {
    prompt: 'Which is a correct use of the distributive property?',
    correct: '$3(x+4)=3x+12$',
    wrong: ['$3(x+4)=3x+4$', '$3(x+4)=x+12$', '$3(x+4)=7x$'],
    explain: ['Multiply the 3 by every term inside: $3\\cdot x+3\\cdot4$.'],
  },
  {
    prompt: 'Why does $-2(x-5)=-2x+10$?',
    correct: 'The −2 multiplies both terms, and (−2)(−5) = +10.',
    wrong: ['Because you subtract 2 from each term.', 'Because negatives cancel out inside parentheses.', 'It should be −2x − 10.'],
    explain: ['$-2\\cdot x=-2x$ and $-2\\cdot(-5)=+10$.'],
  },
])

const simpDist = source('simp-distribute', (tier, rng) => {
  const id = 'simp-distribute'
  if (tier === 'conceptual') return distConcept(rng)
  const a = rng.int(2, 9)
  const b = nonZero(rng, -9, 9)
  if (tier === 'basic') {
    const ans = linear(a, a * b)
    return mathQ(id, tier, `Expand: $${a}(${linear(1, b)})$`, ans, [`$${a}\\cdot x+${a}\\cdot${p(b)}=${ans}$`], {
      form: 'simplified',
      mistakes: [{ latex: linear(a, b), tag: 'partial_distribution' }],
    })
  }
  if (tier === 'standard') {
    let c = nonZero(rng, -6, 6)
    if (a + c === 0) c += 1
    const ans = linear(a + c, a * b)
    return mathQ(
      id,
      tier,
      `Simplify: $${a}(${linear(1, b)})${c < 0 ? '' : '+'}${coef(c, 'x')}$`,
      ans,
      [`Distribute: $${linear(a, a * b)}${c < 0 ? '' : '+'}${coef(c, 'x')}$`, `Combine like terms: $${ans}$`],
      { form: 'simplified' },
    )
  }
  const c = rng.int(2, 6)
  const d = nonZero(rng, -9, 9)
  // a(x+b) - c(x+d) = (a-c)x + (ab - cd)
  const ans = linear(a - c, a * b - c * d)
  return mathQ(
    id,
    tier,
    `Simplify: $${a}(${linear(1, b)})-${c}(${linear(1, d)})$`,
    ans,
    [`Distribute (watch the sign): $${linear(a, a * b)}${joinTerms(['', coef(-c, 'x'), String(-c * d)])}$`, `Combine like terms: $${ans}$`],
    { form: 'simplified', mistakes: [{ latex: linear(a - c, a * b + c * d), tag: 'sign_distribution' }] },
  )
})

// ---------------------------------------------------------------- Factoring

const gcfConcept = conceptual('fact-gcf', [
  {
    prompt: 'Which shows $12x+18$ fully factored?',
    correct: '$6(2x+3)$',
    wrong: ['$2(6x+9)$', '$3(4x+6)$', '$12(x+18)$'],
    explain: ['The greatest common factor of 12 and 18 is 6. The others leave a common factor inside.'],
  },
  {
    prompt: 'How can you check that $4(x+5)$ is a correct factoring of $4x+20$?',
    correct: 'Multiply it back out and see if you get 4x + 20.',
    wrong: ['Add 4 and 5.', 'Check that x is positive.', 'Divide 20 by x.'],
    explain: ['Factoring and distributing undo each other: $4(x+5)=4x+20$ ✓.'],
  },
])

const factGcf = source('fact-gcf', (tier, rng) => {
  const id = 'fact-gcf'
  if (tier === 'conceptual') return gcfConcept(rng)
  if (tier === 'basic') {
    const g = rng.int(2, 9)
    const b = rng.int(1, 9)
    const ans = `${g}(${linear(1, b)})`
    return mathQ(id, tier, `Factor completely: $${linear(g, g * b)}$`, ans, [`GCF of ${g} and ${g * b} is ${g}.`, `$${ans}$`], { form: 'factored' })
  }
  if (tier === 'standard') {
    let a: number, b: number
    do {
      a = rng.int(2, 9)
      b = nonZero(rng, -9, 9)
    } while (gcd(a, b) !== 1)
    const g = rng.int(2, 6)
    const ans = `${g}(${linear(a, b)})`
    return mathQ(
      id,
      tier,
      `Factor completely: $${linear(g * a, g * b)}$`,
      ans,
      [`GCF of ${g * a} and ${Math.abs(g * b)} is ${g}.`, `Divide each term by ${g}: $${ans}$`],
      { form: 'factored' },
    )
  }
  let a: number, b: number
  do {
    a = rng.int(2, 6)
    b = nonZero(rng, -9, 9)
  } while (gcd(a, b) !== 1)
  const g = rng.int(2, 5)
  const ans = `${g}x(${linear(a, b)})`
  return mathQ(
    id,
    tier,
    `Factor completely: $${joinTerms([`${g * a}x^2`, coef(g * b, 'x')])}$`,
    ans,
    [`Both terms share ${g} and $x$, so the GCF is $${g}x$.`, `Divide each term by $${g}x$: $${ans}$`],
    { form: 'factored' },
  )
})

const triConcept = conceptual('fact-trinomial', [
  {
    prompt: 'To factor $x^2+7x+12$, you look for two numbers that...',
    correct: 'multiply to 12 and add to 7',
    wrong: ['add to 12 and multiply to 7', 'multiply to 7 and add to 12', 'both equal 7'],
    explain: ['$(x+a)(x+b)=x^2+(a+b)x+ab$. Here $3\\times4=12$ and $3+4=7$.'],
  },
  {
    prompt: 'Which is a non-example: a factoring that is WRONG?',
    correct: '$x^2+5x+6=(x+1)(x+6)$',
    wrong: ['$x^2+5x+6=(x+2)(x+3)$', '$x^2-x-6=(x-3)(x+2)$', '$x^2-9=(x-3)(x+3)$'],
    explain: ['$(x+1)(x+6)=x^2+7x+6$, not $x^2+5x+6$.'],
  },
])

function binom(r: number) {
  return `(x${r < 0 ? '' : '+'}${r})`
}

const factTri = source('fact-trinomial', (tier, rng) => {
  const id = 'fact-trinomial'
  if (tier === 'conceptual') return triConcept(rng)
  let r: number, s: number
  if (tier === 'basic') {
    r = rng.int(1, 6)
    s = rng.int(1, 6)
  } else {
    do {
      r = nonZero(rng, -8, 8)
      s = nonZero(rng, -8, 8)
    } while (r + s === 0)
  }
  const k = tier === 'advanced' ? rng.int(2, 4) : 1
  const B = k * (r + s)
  const C = k * r * s
  const expr = joinTerms([coef(k, 'x^2'), coef(B, 'x'), String(C)])
  const ans = `${k === 1 ? '' : k}${binom(r)}${binom(s)}`
  const steps =
    k === 1
      ? [`Find two numbers that multiply to ${C} and add to ${B}: ${r} and ${s}.`, `$${ans}$`]
      : [
          `First pull out the GCF ${k}: $${k}(${joinTerms(['x^2', coef(r + s, 'x'), String(r * s)])})$`,
          `Numbers that multiply to ${r * s} and add to ${r + s}: ${r} and ${s}.`,
          `$${ans}$`,
        ]
  return mathQ(id, tier, `Factor completely: $${expr}$`, ans, steps, {
    form: 'factored',
    mistakes: [{ latex: `${k === 1 ? '' : k}${binom(-r)}${binom(-s)}`, tag: 'factor_signs' }],
  })
})

// ---------------------------------------------------------------- Solving equations

const eq1Concept = conceptual('eq-one-step', [
  {
    prompt: 'To solve $x+7=12$, why do we subtract 7 from both sides?',
    correct: 'To undo the +7 while keeping both sides equal.',
    wrong: ['Because 12 − 7 is always the answer.', 'To make the equation longer.', 'We only subtract from the right side.'],
    explain: ['Whatever you do to one side, do to the other. $x+7-7=12-7$, so $x=5$.'],
  },
  {
    prompt: 'Which value is a solution of $3x=21$?',
    correct: '$x=7$',
    wrong: ['$x=18$', '$x=24$', '$x=63$'],
    explain: ['Check: $3\\times7=21$ ✓.'],
  },
])

const eqOne = source('eq-one-step', (tier, rng) => {
  const id = 'eq-one-step'
  if (tier === 'conceptual') return eq1Concept(rng)
  const x = nonZero(rng, -12, 12)
  if (tier === 'basic') {
    const a = rng.int(1, 15)
    return mathQ(id, tier, `Solve for $x$: $x+${a}=${x + a}$`, `x=${x}`, [`Subtract ${a} from both sides: $x=${x + a}-${a}$`, `$x=${x}$`], {
      mistakes: [{ latex: `x=${x + 2 * a}`, tag: 'inverse_operation' }],
    })
  }
  if (tier === 'standard') {
    const a = nonZero(rng, -9, 9)
    return mathQ(id, tier, `Solve for $x$: $${coef(a, 'x')}=${a * x}$`, `x=${x}`, [`Divide both sides by ${p(a)}: $x=\\frac{${a * x}}{${a}}$`, `$x=${x}$`], {
      mistakes: [{ latex: `x=${a * x * a}`, tag: 'inverse_operation' }],
    })
  }
  const a = rng.int(2, 9)
  return mathQ(id, tier, `Solve for $x$: $\\frac{x}{${a}}=${x}$`, `x=${a * x}`, [`Multiply both sides by ${a}: $x=${x}\\times${a}$`, `$x=${a * x}$`])
})

const eq2Concept = conceptual('eq-two-step', [
  {
    prompt: 'For $2x+5=17$, what is the best first step?',
    correct: 'Subtract 5 from both sides.',
    wrong: ['Divide only the 2x by 2.', 'Add 5 to both sides.', 'Subtract 2 from both sides.'],
    explain: ['Undo operations in reverse order: first the +5, then the ×2. $2x=12$, so $x=6$.'],
  },
  {
    prompt: 'Which shows a correct check that $x=4$ solves $3x-2=10$?',
    correct: '$3(4)-2=12-2=10$ ✓',
    wrong: ['$3+4-2=5$', '$3(4-2)=6$', '$10-2=8$, $8\\div3$'],
    explain: ['Substitute the value back into the original equation. Both sides equal 10.'],
  },
])

const eqTwo = source('eq-two-step', (tier, rng) => {
  const id = 'eq-two-step'
  if (tier === 'conceptual') return eq2Concept(rng)
  const x = nonZero(rng, -10, 10)
  if (tier === 'basic' || tier === 'standard') {
    const a = tier === 'basic' ? rng.int(2, 9) : nonZero(rng, -9, 9)
    const b = tier === 'basic' ? rng.int(1, 15) : nonZero(rng, -15, 15)
    const c = a * x + b
    const wordy = tier === 'standard' && a > 0 && b > 0 && x > 0 && rng.next() < WORDY
    const mistakes = (c + b) % a === 0 ? [{ latex: `x=${(c + b) / a}`, tag: 'inverse_operation' as const }] : []
    return mathQ(
      id,
      tier,
      wordy
        ? `A phone plan costs ${b} dollars a month plus ${a} dollars per GB of data. One bill was ${c} dollars. How many GB ($x$) were used?`
        : `Solve for $x$: $${linear(a, b)}=${c}$`,
      `x=${x}`,
      [
        ...(wordy ? [`Write the equation: $${linear(a, b)}=${c}$`] : []),
        `${b > 0 ? 'Subtract' : 'Add'} ${Math.abs(b)} on both sides: $${coef(a, 'x')}=${c - b}$`,
        `Divide by ${p(a)}: $x=${x}$`,
      ],
      { mistakes },
    )
  }
  if (rng.next() < 0.5) {
    const a = rng.int(2, 6)
    const b = nonZero(rng, -9, 9)
    const c = a * (x + b)
    return mathQ(
      id,
      tier,
      `Solve for $x$: $${a}(${linear(1, b)})=${c}$`,
      `x=${x}`,
      [`Distribute: $${linear(a, a * b)}=${c}$`, `$${coef(a, 'x')}=${c - a * b}$`, `$x=${x}$`],
    )
  }
  const a = rng.int(3, 9)
  const c = rng.int(1, a - 1)
  const b = nonZero(rng, -12, 12)
  const d = (a - c) * x + b
  return mathQ(
    id,
    tier,
    `Solve for $x$: $${linear(a, b)}=${linear(c, d)}$`,
    `x=${x}`,
    [`Subtract $${coef(c, 'x')}$ from both sides: $${linear(a - c, b)}=${d}$`, `$${coef(a - c, 'x')}=${d - b}$`, `$x=${x}$`],
  )
})

// ---------------------------------------------------------------- Math words & notation

const VOCAB: ChoiceItem[] = [
  { prompt: 'What does "product" mean?', correct: 'the result of multiplying', wrong: ['the result of adding', 'the result of subtracting', 'the result of dividing'], explain: ['Product → multiply. Sum → add. Difference → subtract. Quotient → divide.'] },
  { prompt: 'What does "quotient" mean?', correct: 'the result of dividing', wrong: ['the result of multiplying', 'the result of adding', 'a number with no remainder'], explain: ['Quotient → divide.'] },
  { prompt: 'In $7x$, what is 7 called?', correct: 'the coefficient', wrong: ['the variable', 'the exponent', 'the constant term'], explain: ['The coefficient is the number multiplying the variable.'] },
  { prompt: 'In $x^3$, what is 3 called?', correct: 'the exponent', wrong: ['the coefficient', 'the base', 'the factor'], explain: ['$x$ is the base and 3 is the exponent: $x\\cdot x\\cdot x$.'] },
  { prompt: 'What does $\\ne$ mean?', correct: 'is not equal to', wrong: ['is about equal to', 'is less than', 'is greater than or equal to'], explain: ['$\\ne$ means "is not equal to".'] },
]

const PHRASES: { phrase: (v: string, a: number) => string; tex: (v: string, a: number) => string; tier: Tier; mistake?: (v: string, a: number) => string }[] = [
  { phrase: (v, a) => `${a} more than a number ${v}`, tex: (v, a) => `${v}+${a}`, tier: 'standard' },
  { phrase: (v, a) => `${a} less than a number ${v}`, tex: (v, a) => `${v}-${a}`, tier: 'standard', mistake: (v, a) => `${a}-${v}` },
  { phrase: (v, a) => `the product of ${a} and a number ${v}`, tex: (v, a) => `${a}${v}`, tier: 'standard' },
  { phrase: (v, a) => `a number ${v} divided by ${a}`, tex: (v, a) => `\\frac{${v}}{${a}}`, tier: 'standard' },
  { phrase: (v, a) => `twice the difference of a number ${v} and ${a}`, tex: (v, a) => `2(${v}-${a})`, tier: 'advanced' },
  { phrase: (v, a) => `${a} less than three times a number ${v}`, tex: (v, a) => `3${v}-${a}`, tier: 'advanced', mistake: (v, a) => `${a}-3${v}` },
  { phrase: (v, a) => `the sum of a number ${v} and ${a}, divided by 2`, tex: (v, a) => `\\frac{${v}+${a}}{2}`, tier: 'advanced' },
]

const wordsConcept = conceptual('words-notation', [
  {
    prompt: 'Why does "5 less than x" mean $x-5$ and not $5-x$?',
    correct: 'You start with x and take 5 away from it.',
    wrong: ['Words are always read left to right.', 'Because 5 comes first in the sentence.', 'Both mean the same thing.'],
    explain: ['"Less than" reverses the order: start with the second quantity, then subtract.'],
  },
  {
    prompt: 'Which phrase does NOT mean $n+4$?',
    correct: '4 less than n',
    wrong: ['4 more than n', 'the sum of n and 4', 'n increased by 4'],
    explain: ['"4 less than n" means $n-4$.'],
  },
])

const words = source('words-notation', (tier, rng) => {
  const id = 'words-notation'
  if (tier === 'conceptual') return wordsConcept(rng)
  if (tier === 'basic') return choiceQ(id, tier, rng.pick(VOCAB), rng)
  const v = rng.pick(['x', 'n'])
  const a = rng.int(2, 12)
  const pool = PHRASES.filter((ph) => ph.tier === tier)
  const ph = rng.pick(pool)
  const ans = ph.tex(v, a)
  return mathQ(id, tier, `Write as an expression: "${ph.phrase(v, a)}"`, ans, [`"${ph.phrase(v, a)}" → $${ans}$`], {
    hint: `Use the variable ${v}.`,
    mistakes: ph.mistake ? [{ latex: ph.mistake(v, a), tag: 'order_less_than' }] : [],
  })
})

export const MATH_SOURCES: QuestionSource[] = [
  mulWhole,
  mulDecimal,
  fracSimplify,
  fracAddSub,
  fracMulDiv,
  negAddSub,
  negMulDiv,
  simpLike,
  simpDist,
  factGcf,
  factTri,
  eqOne,
  eqTwo,
  words,
]
