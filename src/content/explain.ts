import type { ChoiceItem } from '../engine/generators/core'

/**
 * "Can you explain it to a 5-year-old?" checks. The right choice is the simplest
 * explanation that is still correct. Distractors: a wrong idea, a correct but
 * jargon-heavy version, and "just follow the rule" with no reason.
 */
export const EXPLAIN_ITEMS: Record<string, ChoiceItem> = {
  'mul-whole': {
    prompt: 'Explain it to a 5-year-old: why does $23\\times4$ equal $20\\times4$ plus $3\\times4$?',
    correct: '23 is 20 and 3 stuck together. Four groups of 23 is four groups of 20 and four groups of 3.',
    wrong: [
      'Because of the distributive property of multiplication over addition in the integers.',
      'Because you always split the first number.',
      'Because 20 + 3 = 4.',
    ],
    explain: ['Breaking a number into parts and multiplying each part gives the same total: $80+12=92$.'],
  },
  'mul-decimal': {
    prompt: 'Explain it to a 5-year-old: why is $0.5\\times8$ smaller than 8?',
    correct: '0.5 is half, so you only take half of the 8 cookies.',
    wrong: ['Multiplying always makes numbers smaller.', 'Because a factor less than 1 scales the product by a proportional reduction.', 'Because you move the decimal point.'],
    explain: ['$0.5$ means one half. Half of 8 is 4.'],
  },
  'frac-simplify': {
    prompt: 'Explain it to a 5-year-old: why is $\\frac{2}{4}$ the same as $\\frac{1}{2}$?',
    correct: 'Cut a pizza into 4 slices and take 2: that is the same amount as half the pizza.',
    wrong: ['Because 2 and 4 are both even numbers.', 'Because dividing numerator and denominator by their GCF yields an equivalent rational number.', 'They are different because the numbers are different.'],
    explain: ['Same amount of pizza, just cut into a different number of slices.'],
  },
  'frac-addsub': {
    prompt: 'Explain it to a 5-year-old: why can’t you just add the bottoms in $\\frac{1}{2}+\\frac{1}{3}$?',
    correct: 'Halves and thirds are different-sized slices. You have to cut them into same-sized slices before you count them.',
    wrong: ['You can: the answer is $\\frac{2}{5}$.', 'Because addition requires equivalent fractions over the least common multiple of the denominators.', 'Because the rule says to find the LCD.'],
    explain: ['Rewrite both as sixths: $\\frac{3}{6}+\\frac{2}{6}=\\frac{5}{6}$.'],
  },
  'frac-muldiv': {
    prompt: 'Explain it to a 5-year-old: why is $\\frac{1}{2}\\times\\frac{1}{2}$ only $\\frac{1}{4}$?',
    correct: 'It means half of a half. Half of half a sandwich is a quarter of the sandwich.',
    wrong: ['Multiplying makes things bigger, so it should be 1.', 'Because the product of two proper fractions is less than either factor.', 'Because you multiply tops and bottoms.'],
    explain: ['"Times" with fractions means "of": half of $\\frac{1}{2}$ is $\\frac{1}{4}$.'],
  },
  'neg-addsub': {
    prompt: 'Explain it to a 5-year-old: why is $-3+5=2$?',
    correct: 'You owe 3 candies, then get 5. After paying back 3, you have 2 left.',
    wrong: ['Because 5 − 3 = 2 and you ignore the minus.', 'Because adding a positive integer translates right on the number line by its absolute value.', 'Because the bigger number wins.'],
    explain: ['Start at −3 on the number line and move 5 steps right: you land on 2.'],
  },
  'neg-muldiv': {
    prompt: 'Explain it to a 5-year-old: why is $(-2)\\times3=-6$?',
    correct: 'Losing 2 points, three times in a row, means you lost 6 points.',
    wrong: ['Two negatives make a positive.', 'Because the product of numbers with opposite signs is the additive inverse of the product of their magnitudes.', 'Because minus always wins.'],
    explain: ['$(-2)+(-2)+(-2)=-6$.'],
  },
  'simp-like': {
    prompt: 'Explain it to a 5-year-old: why is $3x+2x$ equal to $5x$, but $3x+2$ can’t be combined?',
    correct: '3 apples plus 2 apples is 5 apples. 3 apples plus 2 bananas is still 3 apples and 2 bananas.',
    wrong: ['Because you add all the numbers you see.', 'Because only terms with identical variable parts can be combined via the distributive property.', 'Because x is always 1.'],
    explain: ['$x$ terms count the same kind of thing, so they combine. A plain number is a different kind.'],
  },
  'simp-distribute': {
    prompt: 'Explain it to a 5-year-old: why does $3(x+4)$ become $3x+12$?',
    correct: '3 party bags, each with one toy and 4 candies: that is 3 toys and 12 candies.',
    wrong: ['You only multiply the first thing inside.', 'Because multiplication distributes over addition for all real numbers.', 'Because you remove the parentheses.'],
    explain: ['The 3 multiplies everything in the bag: $3\\cdot x+3\\cdot4$.'],
  },
  'fact-gcf': {
    prompt: 'Explain it to a 5-year-old: why is $6x+9=3(2x+3)$?',
    correct: 'Both parts can be shared into 3 equal groups, so we pull the 3 out front.',
    wrong: ['Because you divide everything by x.', 'Because 3 is the greatest common divisor of the coefficients, factored by the distributive property in reverse.', 'Because factoring makes numbers smaller.'],
    explain: ['$3\\cdot2x=6x$ and $3\\cdot3=9$, so $3(2x+3)$ gives back $6x+9$.'],
  },
  'fact-trinomial': {
    prompt: 'Explain it to a 5-year-old: how do you know $x^2+5x+6=(x+2)(x+3)$?',
    correct: 'Multiply the two brackets back out. If you get the same thing, it’s right.',
    wrong: ['Because 2 + 3 = 6.', 'Because the roots of the quadratic polynomial are −2 and −3 by the factor theorem.', 'Because the numbers are small.'],
    explain: ['$(x+2)(x+3)=x^2+3x+2x+6=x^2+5x+6$ ✓.'],
  },
  'eq-one-step': {
    prompt: 'Explain it to a 5-year-old: why do we subtract 4 from both sides of $x+4=10$?',
    correct: 'An equation is a balanced seesaw. Take the same thing off both sides and it stays balanced.',
    wrong: ['Because 4 is the smaller number.', 'Because applying the additive inverse to both sides preserves equality.', 'So the 4 moves to the other side.'],
    explain: ['$x+4-4=10-4$, so $x=6$.'],
  },
  'eq-two-step': {
    prompt: 'Explain it to a 5-year-old: why undo the $+5$ before the $\\times2$ in $2x+5=17$?',
    correct: 'It’s like unwrapping a present: take off the last thing that was put on first.',
    wrong: ['You can do them in any order and it’s just as easy.', 'Because inverse operations are applied in reverse order of operations.', 'Because addition comes before multiplication.'],
    explain: ['The $x$ was doubled, then 5 was added. Undo in reverse: subtract 5, then divide by 2.'],
  },
  'words-notation': {
    prompt: 'Explain it to a 5-year-old: why does “3 less than x” mean $x-3$?',
    correct: 'You start with x cookies and then 3 get eaten.',
    wrong: ['Because 3 comes first, so it’s $3-x$.', 'Because “less than” denotes subtraction with the subtrahend preceding the phrase.', 'Because “less” means minus.'],
    explain: ['"3 less than x" is what is left after taking 3 away from x: $x-3$.'],
  },
}
