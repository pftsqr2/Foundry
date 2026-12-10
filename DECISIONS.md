# Decisions log

Judgment calls made while building the prototype. Each one is easy to change later.

## Phase 1: Foundation & core learning loop

- **Stack versions.** Vite 8, React 19, TypeScript 7, Tailwind 4, React Router 7, Zustand 5, Dexie 4 (IndexedDB), KaTeX, MathLive, Compute Engine, Papa Parse, Vitest. Linting uses `oxlint`, which the Vite template ships with.
- **Compute Engine is the parser, not the judge.** LaTeX is parsed with `@cortex-js/compute-engine` in raw form (so the student's written form is kept). Equivalence and form checks run on our own small AST with exact rational polynomial arithmetic (numeric sampling as a fallback). The CE's own `isEqual` returned `undefined` for factored vs. expanded forms, and we need to tell "equivalent but unsimplified" apart from "simplified", which a canonicalising CAS hides.
- **"Simplified" means:** a sum of simple monomials, no repeated like terms, no leftover parentheses, no `1x`, fractions in lowest terms with a positive denominator. **"Factored"** means a product whose non-constant factors each have their common factor pulled out, with at least as many non-constant factors as the expected answer.
- **Answer forms per question.** Each math question carries `form: any | simplified | factored | fraction | decimal`. When a required form is not met but the value is right, the result is "almost" (`not_simplified` or `wrong_form`). `1/2` vs `0.5` are interchangeable only when `form` is `any`.
- **Sign error** = the answer equals the negation of the expected answer, or exactly one term has the opposite sign. Two or more flipped terms count as incorrect.
- **Wrong variable** = renaming the student's variables (any one-to-one mapping) makes it equivalent. For equation answers (`x=3`), `y=3` is "almost"; a bare `3` is accepted.
- **Unreadable input** (e.g. `2x+`) is not graded: the student is asked to fix it and the attempt is not used up.
- **Diagnostic answers earn no XP**; they only place. Games and challenges earn 50% XP. "Almost" retry correct earns 50% XP. All in `src/config/learning.ts`.
- **Levels:** level n starts at 50·n·(n−1) total XP (0, 100, 300, 600, …).
- **Mastery rules** (`MASTERY_RULES`): Familiar = 40 XP and 2 correct. Proficient = 120 XP and 3 correct at standard/advanced among the last 12 attempts. Mastered = 300 XP, 2 correct advanced, 1 correct conceptual. Stages never go down.
- **Locked Mastery check:** 3 questions (standard, advanced, advanced), all 3 must be correct. A miss keeps Mastered, sets "review recommended", and the check reopens 7 days later.
- **Conceptual items** are hand-written multiple-choice items per skill (example/non-example or "why does this work"), generated from a small pool with shuffled options. Calculation items are parameterised generators.
- **Math Words & Notation** uses multiple choice (basic, conceptual) and "write the expression" items (standard, advanced).
- **Reference Card gate** is shown once per skill (tracked in `student.cardsSeen`); students can reopen the card anytime.
- **Session state** (role, signed-in demo user, clock offset) is a Zustand store persisted to IndexedDB through the data layer's key-value store. Domain data lives only in repositories.
- **Dev clock** shifts the app clock by whole days (`+1 day`, `+30 days`). It is stored with the session and cleared by Reset.
- **Seed data** is generated deterministically from a fixed seed; all names are fictional. A second fictional school (Lakeview Academy) exists only to populate Global rankings.
