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

## Phase 2: Teacher, admin & parent

- **Import order** is teachers → sections → students. Students whose `section_id` is unknown are skipped with a reason (not silently created). Re-importing updates records matched by ID.
- **Column mapping** is auto-detected from header names and aliases (e.g. "Student Number", "Email", "Class ID") and can be changed per column in the preview. Required: every listed column except `guardian_email`.
- **Unused columns are dropped inside the parser**, so data like addresses or phone numbers never reaches storage or even the preview table. The preview lists them as "Ignored and not stored".
- **Duplicate IDs/emails inside a file:** the first row wins, later rows are errors.
- **Birth year is not in the roster CSV.** For imported students it is estimated from grade, and grade 7 or lower is flagged `under13` (school consent recorded). A real integration should take birth year from the SIS.
- **Claim flow:** the teacher types (or, later, Google provides) their school email; we match the directory record and list sections whose `teacher_id` matches. Sections stay unassigned (`teacherId: null`) until claimed.
- **Independent rosters** create a teacher-owned group with `schoolId: null`. Overlaps with school students (same school email, else same student ID) create a duplicate flag. **Merge** keeps the school record, adds it to the teacher's group, moves the copy's practice history, and deletes the copy. **Keep separate** just closes the flag.
- **Invite codes:** 6 characters from an alphabet without look-alikes (no 0/O/1/I/L), single use, expire after 7 days. Teachers can create codes for their students; admins for any student in their school.
- **Access rules** live in `services/school.ts`: teachers see students in sections they teach plus their own roster; parents only linked children; admins only their school. Views of student records write an audit-log entry (stub).
- **Assignments** are complete when the student has N correct answers per skill after the assignment was created (N set by the teacher, default 5).
- **Diagnostic:** the student picks topics; each skill gets one basic, one standard and one advanced question. Standard + advanced correct → Proficient; standard only (or basic + advanced) → Familiar; else Attempted. Diagnostic never grants Mastered, gives no XP, shows no worked solutions, and its placement acts as a floor.
- **Error breakdown** groups answers by skill into correct first try / fixed on retry / missed retry / incorrect, and shows the most common "almost" reason.

## Phase 3: Engagement

- **Generic item adapter** (`src/engine/games/adapter.ts`) turns any `Question` into a 3-choice item (distractors are a sign flip and small number changes, checked to be non-equivalent), a Spot-the-Mistake item (one number in one solution step is changed; the fix is chosen from three versions of that step), or Match pairs (problem/phrase ↔ value/expression). New topics or hand-authored banks work in the games without game code changes.
- **Falling Blocks** shows one block at a time (clearer on small screens and for screen readers). Fall time starts at 16 s and drops 1 s per block to a 7 s floor. **No-timer mode** is a checkbox, and it is on by default when the device asks for reduced motion.
- **Game and challenge answers earn 50% XP** and count toward mastery evidence like practice does.
- **Rankings metric:** XP earned in the last 7 days. Shared views show the top 5 plus the viewer's own row (with a gap), never a bottom list. Students who opt out are left out; real names never appear.
- **Scope rules:** the class default (set by the teacher) wins when the school allows it; otherwise the school default. When the admin disables Global, it disappears from every picker and is never the default. Global includes only schools that allow it; independent-roster students are not ranked beyond their group.
- **ELA subject filter** exists in rankings and returns empty results until ELA content ships.
- **Friend challenges** are limited to students at the same school who both opted in. Questions come from a seed derived from the challenge id, so both players get the same set. **Live** opponents are simulated from the opponent's recent accuracy on that skill, answering every 2.5–7 s. **Beat the Score** stores the challenger's score; the opponent sees it on their dashboard and challenges page.
- **Nicknames** come from a curated adjective + animal list. Students can pick from generated options at any time; a custom nickname is stored as pending until a teacher approves it.
- **Accessibility pass:** axe-core (WCAG 2 A/AA rules) reports no violations on the main student, teacher, admin and parent pages. Stage badges, feedback and table errors always pair color with an icon or text; all tap targets are at least 44 px; there is a skip link and visible focus rings.
- **Known gaps:** MathLive's on-screen keypad was checked in desktop Chromium only, not on a physical iPad or Chromebook. The JS bundle is large (MathLive + Compute Engine) and is not code-split yet.
