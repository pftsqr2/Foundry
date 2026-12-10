import type { ReferenceCard, Skill, Subject, Topic } from '../domain/types'
import { CARD_EXTRA, SKILL_EXTRA } from './conceptCuts'

export const TOPICS: Topic[] = [
  { id: 'multiplication', subject: 'math', name: 'Multiplication', order: 1 },
  { id: 'fractions', subject: 'math', name: 'Fractions', order: 2 },
  { id: 'negatives', subject: 'math', name: 'Negative Numbers', order: 3 },
  { id: 'simplifying', subject: 'math', name: 'Simplifying Expressions', order: 4 },
  { id: 'factoring', subject: 'math', name: 'Factoring', order: 5 },
  { id: 'equations', subject: 'math', name: 'Solving Equations', order: 6 },
  { id: 'words', subject: 'math', name: 'Math Words & Notation', order: 7 },
]

const s = (id: string, topicId: string, name: string, description: string, order: number): Skill => ({
  id,
  topicId,
  subject: 'math',
  name,
  description,
  order,
  ...SKILL_EXTRA[id],
})

export const SKILLS: Skill[] = [
  s('mul-whole', 'multiplication', 'Multiply whole numbers', 'Multi-digit products using place value.', 1),
  s('mul-decimal', 'multiplication', 'Multiply decimals', 'Place the decimal point correctly.', 2),
  s('frac-simplify', 'fractions', 'Simplify fractions', 'Write fractions in lowest terms.', 3),
  s('frac-addsub', 'fractions', 'Add & subtract fractions', 'Use common denominators.', 4),
  s('frac-muldiv', 'fractions', 'Multiply & divide fractions', 'Multiply across; divide with reciprocals.', 5),
  s('neg-addsub', 'negatives', 'Add & subtract integers', 'Move on the number line; subtracting a negative.', 6),
  s('neg-muldiv', 'negatives', 'Multiply & divide integers', 'Sign rules for products and quotients.', 7),
  s('simp-like', 'simplifying', 'Combine like terms', 'Add coefficients of matching terms.', 8),
  s('simp-distribute', 'simplifying', 'Distribute and simplify', 'Expand parentheses, then combine.', 9),
  s('fact-gcf', 'factoring', 'Factor out the GCF', 'Pull out the greatest common factor.', 10),
  s('fact-trinomial', 'factoring', 'Factor trinomials', 'Factor x² + bx + c.', 11),
  s('eq-one-step', 'equations', 'One-step equations', 'Undo one operation on both sides.', 12),
  s('eq-two-step', 'equations', 'Multi-step equations', 'Undo operations in reverse order.', 13),
  s('words-notation', 'words', 'Translate words & symbols', 'Vocabulary and turning phrases into expressions.', 14),
]

export function skillById(id: string): Skill | undefined {
  return SKILLS.find((k) => k.id === id)
}

export function topicById(id: string): Topic | undefined {
  return TOPICS.find((t) => t.id === id)
}

export function skillsForSubject(subject: Subject): Skill[] {
  return SKILLS.filter((k) => k.subject === subject).sort((a, b) => a.order - b.order)
}

const card = (skillId: string, c: Omit<ReferenceCard, 'id' | 'skillId' | 'subject' | 'whyItMatters' | 'watchOut' | 'compare'>): ReferenceCard => ({
  id: `card-${skillId}`,
  skillId,
  subject: 'math',
  ...CARD_EXTRA[skillId],
  ...c,
})

export const REFERENCE_CARDS: ReferenceCard[] = [
  card('mul-whole', {
    vocabulary: [
      { term: 'factor', meaning: 'a number being multiplied' },
      { term: 'product', meaning: 'the result of multiplying' },
      { term: '$\\times$ or $\\cdot$', meaning: 'both mean multiply' },
    ],
    coreRule: 'Break a number into place-value parts, multiply each part, then add the partial products.',
    examples: [
      { problem: '$7\\times8$', steps: ['$7\\times8=56$'], answer: '$56$' },
      { problem: '$23\\times4$', steps: ['$20\\times4=80$', '$3\\times4=12$', '$80+12=92$'], answer: '$92$' },
    ],
    pitfall: 'Forgetting a partial product: $23\\times4$ is not $80+3$. Multiply every part.',
  }),
  card('mul-decimal', {
    vocabulary: [
      { term: 'decimal place', meaning: 'a digit to the right of the decimal point' },
      { term: 'tenths / hundredths', meaning: '$0.1$ and $0.01$' },
    ],
    coreRule: 'Multiply as whole numbers, then give the answer as many decimal places as the factors have in total.',
    examples: [
      { problem: '$0.3\\times4$', steps: ['$3\\times4=12$', '1 decimal place → $1.2$'], answer: '$1.2$' },
      { problem: '$1.5\\times2.4$', steps: ['$15\\times24=360$', '2 decimal places → $3.60$'], answer: '$3.6$' },
    ],
    pitfall: 'Lining up decimal points like in addition. For multiplication, count the places instead.',
  }),
  card('frac-simplify', {
    vocabulary: [
      { term: 'numerator / denominator', meaning: 'top number / bottom number' },
      { term: 'GCF', meaning: 'greatest common factor: the biggest number that divides both' },
      { term: 'simplest form', meaning: 'top and bottom share no factor except 1' },
    ],
    coreRule: 'Divide the numerator and denominator by their GCF.',
    examples: [
      { problem: '$\\frac{6}{8}$', steps: ['GCF is 2', '$\\frac{6\\div2}{8\\div2}=\\frac{3}{4}$'], answer: '$\\frac{3}{4}$' },
      { problem: '$\\frac{18}{24}$', steps: ['GCF is 6', '$\\frac{18\\div6}{24\\div6}=\\frac{3}{4}$'], answer: '$\\frac{3}{4}$' },
    ],
    pitfall: 'Stopping too early: $\\frac{18}{24}=\\frac{9}{12}$ is not finished, because 9 and 12 still share 3.',
  }),
  card('frac-addsub', {
    vocabulary: [
      { term: 'common denominator', meaning: 'a shared bottom number for both fractions' },
      { term: 'LCD', meaning: 'least common denominator' },
    ],
    coreRule: 'Rewrite with a common denominator, add or subtract the numerators, keep the denominator, then simplify.',
    examples: [
      { problem: '$\\frac{1}{5}+\\frac{2}{5}$', steps: ['Same denominator', '$\\frac{1+2}{5}=\\frac{3}{5}$'], answer: '$\\frac{3}{5}$' },
      { problem: '$\\frac{1}{2}+\\frac{1}{3}$', steps: ['LCD 6', '$\\frac{3}{6}+\\frac{2}{6}=\\frac{5}{6}$'], answer: '$\\frac{5}{6}$' },
    ],
    pitfall: 'Adding the denominators: $\\frac{1}{2}+\\frac{1}{3}\\ne\\frac{2}{5}$.',
  }),
  card('frac-muldiv', {
    vocabulary: [
      { term: 'reciprocal', meaning: 'the fraction flipped: the reciprocal of $\\frac{2}{3}$ is $\\frac{3}{2}$' },
    ],
    coreRule: 'Multiply: tops times tops, bottoms times bottoms. Divide: multiply by the reciprocal of the second fraction.',
    examples: [
      { problem: '$\\frac{2}{3}\\times\\frac{3}{4}$', steps: ['$\\frac{6}{12}$', 'Simplify: $\\frac{1}{2}$'], answer: '$\\frac{1}{2}$' },
      { problem: '$\\frac{1}{2}\\div\\frac{3}{4}$', steps: ['$\\frac{1}{2}\\times\\frac{4}{3}=\\frac{4}{6}$', 'Simplify: $\\frac{2}{3}$'], answer: '$\\frac{2}{3}$' },
    ],
    pitfall: 'Flipping the first fraction instead of the second when dividing.',
  }),
  card('neg-addsub', {
    vocabulary: [
      { term: 'integer', meaning: 'a whole number that can be positive, negative or zero' },
      { term: 'opposite', meaning: 'same distance from 0, other side: the opposite of 4 is −4' },
    ],
    coreRule: 'Adding a positive moves right; adding a negative moves left. Subtracting a number means adding its opposite.',
    examples: [
      { problem: '$-3+8$', steps: ['Start at −3, move 8 right'], answer: '$5$' },
      { problem: '$4-(-6)$', steps: ['$4+6$'], answer: '$10$' },
    ],
    pitfall: 'Thinking $-3-5=2$. Both move left: $-3-5=-8$.',
  }),
  card('neg-muldiv', {
    vocabulary: [{ term: 'sign', meaning: 'whether a number is positive (+) or negative (−)' }],
    coreRule: 'Same signs → positive. Different signs → negative. With many factors, an odd count of negatives makes the result negative.',
    examples: [
      { problem: '$(-4)(6)$', steps: ['Different signs → negative'], answer: '$-24$' },
      { problem: '$(-20)\\div(-5)$', steps: ['Same signs → positive'], answer: '$4$' },
    ],
    pitfall: 'Using the addition rules: $(-3)(-3)$ is $9$, not $-6$.',
  }),
  card('simp-like', {
    vocabulary: [
      { term: 'term', meaning: 'a number, a variable, or their product, separated by + or −' },
      { term: 'like terms', meaning: 'terms with the same variable and exponent' },
      { term: 'coefficient', meaning: 'the number in front of a variable' },
    ],
    coreRule: 'Add or subtract the coefficients of like terms. Keep each term’s sign with it.',
    examples: [
      { problem: '$3x+5x$', steps: ['$(3+5)x$'], answer: '$8x$' },
      { problem: '$4x-2+x+7$', steps: ['$(4x+x)+(-2+7)$'], answer: '$5x+5$' },
    ],
    pitfall: 'Combining unlike terms: $3x+2$ cannot become $5x$.',
  }),
  card('simp-distribute', {
    vocabulary: [{ term: 'distribute', meaning: 'multiply the outside number by every term inside the parentheses' }],
    coreRule: '$a(b+c)=ab+ac$. Then combine like terms.',
    examples: [
      { problem: '$3(x+4)$', steps: ['$3\\cdot x+3\\cdot4$'], answer: '$3x+12$' },
      { problem: '$2(x-1)-3(x+2)$', steps: ['$2x-2-3x-6$'], answer: '$-x-8$' },
    ],
    pitfall: 'Only multiplying the first term: $3(x+4)\\ne3x+4$. And a minus in front changes every sign inside.',
  }),
  card('fact-gcf', {
    vocabulary: [
      { term: 'factor (verb)', meaning: 'rewrite as a product' },
      { term: 'GCF', meaning: 'the greatest factor shared by every term' },
    ],
    coreRule: 'Find the GCF of all terms, write it outside the parentheses, and divide each term by it.',
    examples: [
      { problem: '$5x+15$', steps: ['GCF is 5'], answer: '$5(x+3)$' },
      { problem: '$6x^2+9x$', steps: ['GCF is $3x$'], answer: '$3x(2x+3)$' },
    ],
    pitfall: 'Using a common factor that is not the greatest: $2(3x+6)$ is not fully factored.',
  }),
  card('fact-trinomial', {
    vocabulary: [
      { term: 'trinomial', meaning: 'a polynomial with three terms' },
      { term: 'binomial', meaning: 'a polynomial with two terms, like $(x+2)$' },
    ],
    coreRule: 'For $x^2+bx+c$, find two numbers that multiply to $c$ and add to $b$: $(x+r)(x+s)$. Pull out any GCF first.',
    examples: [
      { problem: '$x^2+5x+6$', steps: ['$2\\times3=6$, $2+3=5$'], answer: '$(x+2)(x+3)$' },
      { problem: '$x^2-x-12$', steps: ['$(-4)(3)=-12$, $-4+3=-1$'], answer: '$(x-4)(x+3)$' },
    ],
    pitfall: 'Matching the sum but not the product (or the other way round). Check by multiplying back out.',
  }),
  card('eq-one-step', {
    vocabulary: [
      { term: 'solve', meaning: 'find the value of the variable that makes the equation true' },
      { term: 'inverse operation', meaning: 'the operation that undoes another (+ and −, × and ÷)' },
    ],
    coreRule: 'Do the inverse operation to both sides to get the variable alone.',
    examples: [
      { problem: '$x+9=14$', steps: ['Subtract 9 from both sides'], answer: '$x=5$' },
      { problem: '$-4x=20$', steps: ['Divide both sides by −4'], answer: '$x=-5$' },
    ],
    pitfall: 'Changing only one side of the equation.',
  }),
  card('eq-two-step', {
    vocabulary: [{ term: 'isolate', meaning: 'get the variable alone on one side' }],
    coreRule: 'Simplify each side first, collect variable terms on one side, then undo + and − before × and ÷.',
    examples: [
      { problem: '$3x+4=19$', steps: ['$3x=15$', '$x=5$'], answer: '$x=5$' },
      { problem: '$5x-3=2x+9$', steps: ['$3x-3=9$', '$3x=12$', '$x=4$'], answer: '$x=4$' },
    ],
    pitfall: 'Dividing before subtracting: in $3x+4=19$, dividing by 3 first leaves a messy $\\frac{4}{3}$.',
  }),
  card('words-notation', {
    vocabulary: [
      { term: 'sum / difference', meaning: 'add / subtract' },
      { term: 'product / quotient', meaning: 'multiply / divide' },
      { term: 'twice', meaning: 'two times' },
      { term: 'less than', meaning: 'subtract, but the order flips' },
    ],
    coreRule: 'Find the operation words, then write the quantities in the order the phrase means (not always the order they appear).',
    examples: [
      { problem: '"7 more than n"', steps: ['more than → add'], answer: '$n+7$' },
      { problem: '"4 less than twice x"', steps: ['twice x → $2x$', 'less than → subtract 4 from it'], answer: '$2x-4$' },
    ],
    pitfall: 'Writing "4 less than x" as $4-x$. It means $x-4$.',
  }),
]

export function cardForSkill(skillId: string): ReferenceCard | undefined {
  return REFERENCE_CARDS.find((c) => c.skillId === skillId)
}
