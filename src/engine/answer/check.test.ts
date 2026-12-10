import { describe, expect, it } from 'vitest'
import { checkAnswer, checkMath } from './check'

const v = (input: string, expected: string, form: Parameters<typeof checkMath>[2] = 'any') =>
  checkMath(input, expected, form)

describe('answer checking: correct', () => {
  it('accepts the exact answer', () => {
    expect(v('2x+3', '2x+3', 'simplified').verdict).toBe('correct')
  })
  it('accepts equivalent simplified forms (commutative)', () => {
    expect(v('3+2x', '2x+3', 'simplified').verdict).toBe('correct')
    expect(v('2+3x-x^2', '-x^2+3x+2', 'simplified').verdict).toBe('correct')
  })
  it('accepts 1/2 and 0.5 when no form is specified', () => {
    expect(v('0.5', '\\frac{1}{2}').verdict).toBe('correct')
    expect(v('\\frac{1}{2}', '0.5').verdict).toBe('correct')
    expect(v('\\frac{2}{4}', '\\frac{1}{2}').verdict).toBe('correct')
  })
  it('accepts negative numbers in several notations', () => {
    expect(v('-6', '-6').verdict).toBe('correct')
    expect(v('-\\frac{3}{4}', '\\frac{-3}{4}', 'any').verdict).toBe('correct')
  })
  it('accepts equation answers written with or without the variable', () => {
    expect(v('3', 'x=3').verdict).toBe('correct')
    expect(v('x=3', 'x=3').verdict).toBe('correct')
    expect(v('3=x', 'x=3').verdict).toBe('correct')
  })
  it('accepts factored answers in any factor order', () => {
    expect(v('(x+3)(x+2)', '(x+2)(x+3)', 'factored').verdict).toBe('correct')
    expect(v('2(x+4)', '2(x+4)', 'factored').verdict).toBe('correct')
  })
  it('accepts multiplication written with \\times or \\cdot', () => {
    expect(v('3\\times4', '12').verdict).toBe('correct')
  })
})

describe('answer checking: simplified vs unsimplified', () => {
  it('flags an unreduced fraction as almost', () => {
    const r = v('\\frac{4}{8}', '\\frac{1}{2}', 'simplified')
    expect(r.verdict).toBe('almost')
    expect(r.reason).toBe('not_simplified')
    expect(r.hint).toBeTruthy()
  })
  it('flags uncleared parentheses / like terms as almost', () => {
    expect(v('2(x+1)+x', '3x+2', 'simplified').reason).toBe('not_simplified')
    expect(v('x+x+2', '2x+2', 'simplified').reason).toBe('not_simplified')
    expect(v('5x-2x+1', '3x+1', 'simplified').reason).toBe('not_simplified')
  })
  it('flags expanded form when factored form is required', () => {
    const r = v('x^2+5x+6', '(x+2)(x+3)', 'factored')
    expect(r.verdict).toBe('almost')
    expect(r.reason).toBe('wrong_form')
  })
  it('flags a partially factored answer', () => {
    expect(v('2(2x+4)', '4(x+2)', 'factored').reason).toBe('not_simplified')
  })
  it('flags a decimal when a fraction is required', () => {
    expect(v('0.5', '\\frac{1}{2}', 'fraction').reason).toBe('wrong_form')
  })
  it('does not flag unsimplified forms when the skill does not require it', () => {
    expect(v('2(x+1)+x', '3x+2', 'any').verdict).toBe('correct')
  })
})

describe('answer checking: wrong variable', () => {
  it('flags the right structure with the wrong variable', () => {
    const r = v('3y+2', '3x+2', 'simplified')
    expect(r.verdict).toBe('almost')
    expect(r.reason).toBe('wrong_variable')
  })
  it('flags y=3 when the equation is solved for x', () => {
    expect(v('y=3', 'x=3').reason).toBe('wrong_variable')
  })
})

describe('answer checking: sign error', () => {
  it('flags a negated number', () => {
    expect(v('6', '-6').reason).toBe('sign_error')
    expect(v('x=-3', 'x=3').reason).toBe('sign_error')
  })
  it('flags one term with the wrong sign', () => {
    expect(v('3x-2', '3x+2', 'simplified').reason).toBe('sign_error')
    expect(v('-3x+2', '3x+2', 'simplified').reason).toBe('sign_error')
  })
  it('flags a fully negated expression', () => {
    expect(v('-3x-2', '3x+2').reason).toBe('sign_error')
  })
})

describe('answer checking: incorrect and invalid', () => {
  it('marks a wrong value incorrect', () => {
    expect(v('7', '6').verdict).toBe('incorrect')
    expect(v('3x+5', '3x+2').verdict).toBe('incorrect')
    expect(v('(x+1)(x+6)', '(x+2)(x+3)', 'factored').verdict).toBe('incorrect')
  })
  it('does not treat a two-term sign change as a sign error', () => {
    expect(v('x^2-5x-6', 'x^2+5x+6').verdict).toBe('incorrect')
  })
  it('reports unreadable input as invalid (not graded)', () => {
    expect(v('', '3').verdict).toBe('invalid')
    expect(v('2x+', '3').verdict).toBe('invalid')
  })
})

describe('other answer formats', () => {
  it('checks multiple choice', () => {
    expect(checkAnswer({ kind: 'choice', correctIndex: 2 }, 2).verdict).toBe('correct')
    expect(checkAnswer({ kind: 'choice', correctIndex: 2 }, 1).verdict).toBe('incorrect')
  })
  it('checks short text case-insensitively', () => {
    expect(checkAnswer({ kind: 'text', accepted: ['Coefficient'] }, ' coefficient ').verdict).toBe('correct')
  })
})
