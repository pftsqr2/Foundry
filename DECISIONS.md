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

## Round 2: Engagement and calm feedback

- **Hint ladder:** 3 steps per question: where to start → the key idea or sign to watch → the first worked step. The first two come from each skill (`src/content/conceptCuts.ts`); the third is the question's first solution line. **Hints never reduce base XP.** A first-try correct answer with zero hints earns a small **solo bonus (+5 XP)** in practice and assignments. Hints are off in the diagnostic and in 30-day mastery checks, since those measure independent performance.
- **Misconception tags:** "almost" answers are tagged from the checker's reason, mapped per skill (a sign slip in *Distribute* becomes "Minus sign when distributing"). Plain misses are matched against mistakes that the generator predicts for that question (for example, adding the denominators, or a missing partial product). The tag drives both the feedback tip and the Bug Bank group. Predicted mistakes that are equal to the answer are dropped, and a test checks that they are never graded as correct. Anything that is not recognized is tagged "Other slip".
- **Bug Bank:** every miss and "almost" answer from practice, assignments and mastery checks is saved with the question and the student's answer. "Review my 5 weak problems" picks round-robin across the most frequent tags, so one tag can't fill the set. A correct replay marks the entry as fixed; a miss keeps it. A replay does not create new entries.
- **Session length:** Quick Warm-up (3 questions, about 3 min), Focus Set (5, about 5 min) and Mastery Push (10, about 10 min). Lengths are by question count, not a countdown, so there is a clear finish ("✓ Set complete") with no time pressure. The minute values are estimates.
- **Weekly goal instead of a streak:** 3 practice days per week (Mon–Sun, any days). A missed day never resets anything. The goal is shown on the dashboard and on the completion screen.
- **Recovery loop:** after 2 misses in a row (an incorrect answer or a missed retry) in practice or assignments, the student is offered a **Quick warm-up** once per session: 2 basic items from the skill's first prerequisite, or from the same skill if it has none. It is optional ("Keep going" skips it). Each correct warm-up earns +5 XP. Warm-ups count toward mastery evidence for their own skill, but not toward the set's score.
- **Falling Blocks:** the first three blocks take 30, 26 and 22 s, then 16 s down to a 7 s floor. The first mistake (a wrong tap or a block that lands) uses up a 🛡 shield, which keeps the combo. Pause hides the question so it can't be read while paused. The attempt is still recorded honestly as incorrect for mastery; the shield protects only the game combo.
- **Calm colors:** student feedback uses emerald for correct, amber for almost and slate for not yet. Red is never used. The Match & Translate wrong state changed from red to amber. Red stays only in admin CSV import errors, where it marks data problems rather than a student's answer.
- **Keypad never covers input:** when MathLive's keypad opens, the page is padded by the keypad's height and the `[data-answer-area]` (input, status and Submit) is scrolled above it. Checked in headless Chromium at 820×1180, 1180×820, 1024×768 (touch) and 1366×768: Submit sat 12–39 px above the keypad in all four. This has not been checked on a physical iPad or Chromebook.
- **Why it matters / 15-second concept cut:** each Reference Card now opens with 💡 Why it matters, one rule, ⚠ a watch-out, and a ✓ correct vs ✗ common-mistake pair. Vocabulary and worked examples are in a collapsible section. The Why-it-matters lines are **sample text for Jay to edit**, in `src/content/conceptCuts.ts`. The same line also shows on the practice screen.
- **"Explain it to a 5-year-old":** each skill has a "pick the simplest correct explanation" item (`src/content/explain.ts`). Distractors are a wrong idea, a jargon-heavy version that is technically correct, and a rule with no reason. These appear as concept-check items, and from Proficient up every Focus or Mastery Push set includes one. **Mastered now also needs 1 correct explain item.** After one of these items, the student can optionally write their own explanation, which goes to the teacher's **Explanations** page (rate "Clear and simple" or "Needs another try", plus a note). `registerExplanationGrader()` in `src/services/explanations.ts` is the hook for AI grading later. Nothing is registered, so a teacher reviews every explanation. Teacher ratings are not shown to the student yet.
- **Reading load:** about 30% of standard items in five skills are one-sentence real-life word problems (theater seats, snack prices, pizza, temperature, phone plan). The rest stay symbol-only.
- **Teacher error table:** added a "Top misconception" column next to the "almost" pattern.
- **Seed:** Avery has a few Bug Bank items, and Ms. Rivera has 2 student explanations to review (all fictional). Browsers that already hold demo data need **Reset demo data** to see them.

## Round 3: Instant feedback and the Bluewhale look

- **Instant right/wrong:** every answer is marked right away (✓ green, ✗ amber, never red). A correct answer moves to the next question by itself after about 0.9 s in practice, or 0.7 s in Beat the Score and Live duels. A miss stays on screen with a **Why?** button that reveals the worked solution **one step per tap** ("Next step", or "Show all"). If the chosen distractor matches a predicted mistake, its tip ("Subtracting a negative is adding…") shows above the steps. "Explain it simply" items do not auto-advance, so the optional write-in box stays reachable.
- **Challenge distractors** now come from the generator's predicted mistakes first, so a wrong pick in a duel can usually say *why* it was wrong.
- **Bluewhale theme:** the brand's blue scale replaces Tailwind's (blue-700 `#10528c` passes AA both ways), with a mist-blue background, a wave under the header, Nunito from Google Fonts, and an original whale mascot drawn in SVG (`src/components/Whale.tsx`). The whale appears in only a few places: the logo, the dashboard greeting, Set complete, level-up toasts, and the empty Bug Bank. The brand name lives in `src/config/brand.ts` because trademark clearance is still open.
- **Falling Blocks, round 3:** answers are now **typed** (MathLive input with the keypad), not picked, and checked with the same answer checker as practice ("almost" counts as a miss in the game). Each round is 3 Easy (basic), 4 Medium (standard) and 3 Hard (advanced) blocks, whatever the student's stage. The fall is redrawn every animation frame and the speed changed to 18, 16 and 14 s, then down to an 8 s floor. The earlier 30 s start barely moved and looked frozen. The play area shrinks when the keypad opens, so the block, the answer box and Submit all stay visible: checked at 1024×768 and 820×1180. Missed blocks are listed at the end with a step-by-step Why?. No-timer mode still starts on when the device asks for reduced motion, with a note saying how to turn it off.

## Round 4: Overall difficulty one step lower

- **Why:** many of Jay's students stopped learning math in elementary school, so the easiest items have to be truly easy.
- **How:** `DIFFICULTY_SHIFT = 1` in `src/config/learning.ts`. The registry serves every tier one step easier:
  - **basic** is a new *foundation* item (`src/engine/generators/foundation.ts`). These are elementary-level, one operation, with small numbers: times tables up to 5×9, 0.3×2, simplifying by 2, same-denominator fractions, 3 − 7 on a number line, x + 3x, 2(x + 4), factoring out 2, x + 5 = 9, 2x + 3 = 7, "a number plus 4".
  - **standard** serves the original basic, and **advanced** serves the original standard.
  - Conceptual and explain items are unchanged.

  Questions keep the tier label they were asked for, so XP, mastery thresholds and stage rules did not change. Set the value to 0 to restore the original difficulty.
- **Stretch for strong students:** Mastered and Locked sets still draw their advanced items from the **original** advanced tier, so the hardest problems are still there for those who reach them.
- **Applies everywhere questions are generated:** practice, the diagnostic, 30-day mastery checks, Falling Blocks (3 foundation, 4 original-basic, 3 original-standard), duels, Spot the Mistake and Match.
- **Diagnostic placement** now places students on the easier scale. A student placed at Proficient has shown original-basic and original-standard work.
- **Tone:** foundation prompts use plain, adult wording, and "Why it matters" still links each skill to high-school algebra and real life, so easier does not feel childish.
