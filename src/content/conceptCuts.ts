import type { ReferenceCard, Skill } from '../domain/types'

/**
 * Teacher-editable content added for engagement:
 * - whyItMatters: one line linking the skill to high-school algebra or real life (sample text; edit freely)
 * - the "15-second concept cut": watch-out + correct vs. common mistake
 * - hint ladder steps 1 and 2 (step 3 is the first worked step of each question)
 * - prerequisites used for recovery warm-ups
 */
export const SKILL_EXTRA: Record<string, Pick<Skill, 'prerequisites' | 'hintStart' | 'hintConcept'>> = {
  'mul-whole': { prerequisites: [], hintStart: 'Split the bigger number into tens and ones.', hintConcept: 'Multiply each part, then add every partial product.' },
  'mul-decimal': { prerequisites: ['mul-whole'], hintStart: 'Ignore the decimal points and multiply as whole numbers.', hintConcept: 'Count the decimal places in both factors; the answer gets that many.' },
  'frac-simplify': { prerequisites: ['mul-whole'], hintStart: 'List a number that divides both the top and the bottom.', hintConcept: 'Use the greatest common factor so you only divide once.' },
  'frac-addsub': { prerequisites: ['frac-simplify'], hintStart: 'Are the denominators the same? If not, find a common one.', hintConcept: 'Add or subtract only the tops. The bottom stays the same.' },
  'frac-muldiv': { prerequisites: ['frac-simplify'], hintStart: 'Multiplying: tops × tops and bottoms × bottoms. Dividing: flip the second fraction first.', hintConcept: 'Simplify at the end (or cancel common factors first).' },
  'neg-addsub': { prerequisites: [], hintStart: 'Picture a number line. Where do you start?', hintConcept: 'Subtracting a negative is the same as adding its opposite.' },
  'neg-muldiv': { prerequisites: ['mul-whole', 'neg-addsub'], hintStart: 'Multiply the numbers without signs first.', hintConcept: 'Same signs → positive. Different signs → negative.' },
  'simp-like': { prerequisites: ['neg-addsub'], hintStart: 'Circle the terms with the same variable part.', hintConcept: 'Each term keeps the sign in front of it.' },
  'simp-distribute': { prerequisites: ['simp-like', 'neg-muldiv'], hintStart: 'Multiply the outside number by each term inside.', hintConcept: 'A minus in front of parentheses changes every sign inside.' },
  'fact-gcf': { prerequisites: ['simp-distribute'], hintStart: 'What is the biggest number (and variable) that divides every term?', hintConcept: 'Check by distributing your answer back out.' },
  'fact-trinomial': { prerequisites: ['fact-gcf', 'neg-muldiv'], hintStart: 'Find two numbers that multiply to the last number.', hintConcept: 'They must also add to the middle number, signs included.' },
  'eq-one-step': { prerequisites: ['neg-addsub'], hintStart: 'What is being done to x?', hintConcept: 'Do the opposite operation to both sides.' },
  'eq-two-step': { prerequisites: ['eq-one-step', 'simp-distribute'], hintStart: 'Get the x-term alone first: undo + or − on both sides.', hintConcept: 'Then undo × or ÷. Keep both sides balanced.' },
  'words-notation': { prerequisites: [], hintStart: 'Underline the operation words (sum, product, less than…).', hintConcept: '"Less than" flips the order: "5 less than x" is x − 5.' },
}

export const CARD_EXTRA: Record<string, Pick<ReferenceCard, 'whyItMatters' | 'watchOut' | 'compare'>> = {
  'mul-whole': {
    whyItMatters: 'Breaking numbers apart is the same move you’ll use to multiply polynomials like (x + 3)(x + 4).',
    watchOut: 'Multiply every part, not just the tens.',
    compare: { correct: '$23\\times4=80+12=92$', mistake: '$23\\times4=80+3=83$', note: 'The 3 was never multiplied by 4.' },
  },
  'mul-decimal': {
    whyItMatters: 'Prices, tax and unit rates: 2.5 dollars × 4 is the math behind every receipt.',
    watchOut: 'Count decimal places; don’t line up the points.',
    compare: { correct: '$0.4\\times0.2=0.08$', mistake: '$0.4\\times0.2=0.8$', note: 'Two decimal places in the factors → two in the answer.' },
  },
  'frac-simplify': {
    whyItMatters: 'Simplified fractions make algebra answers readable, and tests expect them.',
    watchOut: 'Keep dividing until top and bottom share no factor.',
    compare: { correct: '$\\frac{18}{24}=\\frac{3}{4}$', mistake: '$\\frac{18}{24}=\\frac{9}{12}$ (stop)', note: '9 and 12 still share 3.' },
  },
  'frac-addsub': {
    whyItMatters: 'Combining rates and solving equations with fractions both need common denominators.',
    watchOut: 'Never add the denominators.',
    compare: { correct: '$\\frac{1}{2}+\\frac{1}{3}=\\frac{5}{6}$', mistake: '$\\frac{1}{2}+\\frac{1}{3}=\\frac{2}{5}$', note: 'Make same-sized pieces first.' },
  },
  'frac-muldiv': {
    whyItMatters: 'Scaling recipes and solving equations like ⅔x = 8 both use this rule.',
    watchOut: 'When dividing, flip the second fraction only.',
    compare: { correct: '$\\frac{1}{2}\\div\\frac{3}{4}=\\frac{1}{2}\\times\\frac{4}{3}$', mistake: '$\\frac{1}{2}\\div\\frac{3}{4}=\\frac{2}{1}\\times\\frac{3}{4}$', note: 'The first fraction stays as it is.' },
  },
  'neg-addsub': {
    whyItMatters: 'Temperatures, bank balances and score differences all go below zero.',
    watchOut: 'Two minus signs in a row (− −) means add.',
    compare: { correct: '$4-(-6)=10$', mistake: '$4-(-6)=-2$', note: 'Taking away a debt leaves you better off.' },
  },
  'neg-muldiv': {
    whyItMatters: 'Sign rules decide whether your final algebra answer is right or off by a minus.',
    watchOut: 'Count the negatives: even → +, odd → −.',
    compare: { correct: '$(-3)(-4)=12$', mistake: '$(-3)(-4)=-12$', note: 'Two negatives multiply to a positive.' },
  },
  'simp-like': {
    whyItMatters: 'Every equation you solve starts by tidying each side with like terms.',
    watchOut: 'The sign in front belongs to the term.',
    compare: { correct: '$4x-2+x+7=5x+5$', mistake: '$4x-2+x+7=5x+9$', note: '−2 + 7 is 5, not 9.' },
  },
  'simp-distribute': {
    whyItMatters: 'This rule stops sign mistakes when you solve for x in multi-step equations.',
    watchOut: 'A minus outside flips every sign inside.',
    compare: { correct: '$-2(x-5)=-2x+10$', mistake: '$-2(x-5)=-2x-10$', note: '(−2)(−5) is +10.' },
  },
  'fact-gcf': {
    whyItMatters: 'Factoring is how you solve quadratics and simplify algebraic fractions later.',
    watchOut: 'Pull out the greatest common factor, not just any factor.',
    compare: { correct: '$12x+18=6(2x+3)$', mistake: '$12x+18=2(6x+9)$', note: '6x and 9 still share a 3.' },
  },
  'fact-trinomial': {
    whyItMatters: 'Factored form shows where a parabola crosses the x-axis.',
    watchOut: 'Check signs by multiplying back out.',
    compare: { correct: '$x^2-x-12=(x-4)(x+3)$', mistake: '$x^2-x-12=(x+4)(x-3)$', note: 'That gives +x, not −x.' },
  },
  'eq-one-step': {
    whyItMatters: 'Every formula you rearrange (like d = rt for t) is a one-step equation.',
    watchOut: 'Do the same thing to both sides.',
    compare: { correct: '$x+9=14 \\Rightarrow x=5$', mistake: '$x+9=14 \\Rightarrow x=23$', note: 'Undo +9 with −9, not +9.' },
  },
  'eq-two-step': {
    whyItMatters: 'Phone plans, taxi fares and gym fees: “fixed fee + rate × amount” is a two-step equation.',
    watchOut: 'Undo + and − before × and ÷.',
    compare: { correct: '$3x+4=19 \\Rightarrow 3x=15 \\Rightarrow x=5$', mistake: '$3x+4=19 \\Rightarrow x+4=\\frac{19}{3}$', note: 'Dividing first only split part of the left side.' },
  },
  'words-notation': {
    whyItMatters: 'Word problems on every test start by turning a sentence into an expression.',
    watchOut: '“Less than” flips the order.',
    compare: { correct: '“4 less than x” → $x-4$', mistake: '“4 less than x” → $4-x$', note: 'Start with x, then take 4 away.' },
  },
}
