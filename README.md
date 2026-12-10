# MathFoundry (prototype)

A clickable prototype of a basic-skills intervention app for high school math, built so ELA can be added later. Everything runs in the browser with local storage (IndexedDB). No backend, no real sign-in, all data is fictional.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # type check + lint + unit tests
npm run build      # production build in dist/
```

Requires Node 20+.

## The prototype bar (top, yellow)

- **Role buttons** switch between Student, Teacher, Admin and Parent.
- **Signed in as** picks which demo person you are (sign-in is simulated).
- **Clock: +1 day / +30 days** moves the app clock forward (dev only) to test the 30-day mastery check. "reset clock" puts it back.
- **Reset demo data** wipes local storage and reloads the sample school.

## Sample data

Maplewood High School (fictional): admin Dr. Ellis Harmon; teachers Ms. Rivera and Mr. Chen (claimed), Anika Patel (not claimed yet), Mr. Okafor (independent, no school); 4 school sections + 1 club group; 26 students; parent Morgan Brooks linked to Avery and Jamie Brooks; parent Riley Kim not linked yet. A second school, Lakeview Academy, only feeds Global rankings.

Sample CSVs are in `public/samples/` (also linked from the import screens).

## How to test each role

### Student (default: Avery Brooks)
1. **Dashboard:** level, XP bar, recommended next skill, assignments, mastery badges per skill (Avery has 🔒 Locked Mastery on *Multiply whole numbers*), class rank, waiting challenges.
2. **Practice:** open any not-started skill (e.g. *Distribute and simplify*). The Reference Card appears first; click "I've read it". Answer with the keyboard or the **Keypad** button.
   - "You're almost there!" retry: give an answer with the right value but not simplified (e.g. if the answer is `5x+3`, type `2x+3x+3`), use `y` instead of `x` (wrong variable), or flip one sign. The second try is graded normally.
   - A wrong answer shows calm feedback and the worked solution.
3. **Level-up / new stage** celebrations appear as you earn XP (motion is off if your device prefers reduced motion).
4. **30-day Locked Mastery check:** Avery reached Mastered on *Combine like terms* 26 days ago. Click **+30 days**; a "Mastery checks ready" card appears. Get 3/3 to lock it, or miss one to stay Mastered with a review recommended (retry unlocks 7 days later). Diego Alvarez already has a check due without moving the clock.
5. **Diagnostic:** "Diagnostic" tab, choose topics, answer 3 questions per skill; you're placed up to Proficient. No XP, no reference cards.
6. **Games:** Falling Blocks (try the no-timer mode), Spot the Mistake, Match & Translate (pick *Translate words & symbols*).
7. **Rankings:** switch Individual / Class / School / Global and the subject filter. Only top 5 + your own row; nicknames only.
8. **Challenges:** Avery has a Beat-the-Score challenge waiting from a classmate. Start a Live duel (simulated opponent) or send a Beat-the-Score; switch to that classmate in the bar to answer it.
9. **My profile:** change nickname, request a custom one (needs teacher approval), opt out of rankings/challenges.
10. **Round 2 (engagement):** click **Reset demo data** first.
    - Open *Multi-step equations*: see the 15-second concept cut and pick a session length (3 / 5 / 10 questions).
    - In a question, tap **💡 Need a hint?** up to 3 times. XP is unchanged; a no-hint correct answer shows "+5 solo bonus".
    - Miss twice in a row: a **Quick warm-up** offer appears (2 easy items, +5 XP each).
    - **Bug Bank** tab: misses grouped by misconception, with **Review my 5 weak problems**.
    - Dashboard: weekly goal dots (3 days a week) and the Bug Bank card.
    - Falling Blocks: blocks visibly fall; type the answer (keypad works); 3 easy → 4 medium → 3 hard; 🛡 first-mistake shield, ⏸ Pause; missed blocks get a step-by-step Why? at the end.
    - At Proficient and above, sets include an "Explain it simply" item. Afterwards you can send your own explanation, which appears for Ms. Rivera under **Teacher → Explanations**.

### Teacher
1. **Claim flow:** sign in as *Anika Patel (not claimed yet)*, click Continue (email is pre-filled), confirm a display name, claim the Pre-Algebra section.
2. **Ms. Rivera:** open a section to see the roster (real names for the teacher, nicknames shown), skill-level error breakdown (first try / fixed on retry / missed retry / incorrect + top "almost" pattern), assignments with due dates, the class ranking default, and parent invite codes. Ms. Rivera's dashboard also has a pending nickname request.
3. **Independent roster:** sign in as *Mr. Okafor*: a duplicate flag is waiting (a club student matches a Maplewood record). Choose Merge or Keep separate. Upload `public/samples/roster.csv` under "Upload roster" to create another group; the Priya Raman row will be flagged.

### Admin (Dr. Ellis Harmon)
1. **Analytics:** school-wide mastery by skill (chart + table), sections, weekly activity.
2. **Import CSV:** import `teachers.csv`, then `sections.csv`, then `students.csv` from the samples. The preview highlights bad cells, duplicate IDs and missing columns; you can remap columns; address/phone columns are listed as "Ignored and not stored".
3. **Settings:** default ranking scope, turn Global rankings off (it then disappears for students).
4. **People & invites:** claim status of teachers, parent invite codes for any student, audit log.

### Parent
1. Sign in as *Riley Kim (not linked yet)* and enter code **K7Q2MX** (a seeded code). The code works once and expires after 7 days.
2. Sign in as *Morgan Brooks* to see two linked children: level, mastered skills, recent activity, assignments, skill table. Read-only.

## Code map

- `src/domain/types.ts`: data model (subject tags, tiers, consent/visibility, audit log).
- `src/engine/`: pure logic with unit tests: answer checking, XP/mastery, question generators, CSV parser, invite codes, rankings, game item adapter.
- `src/config/learning.ts`: all XP, level and mastery thresholds.
- `src/content/curriculum.ts`: topics, skills, reference cards.
- `src/data/`: repository interfaces (`repos.ts`), the Dexie/IndexedDB implementation, seed data. Swap `src/data/index.ts` to change backends.
- `src/services/`: app operations (record answers, claim, import, invites, rankings, challenges).
- `src/features/`: screens per role.

See `DECISIONS.md` for the judgment calls behind the rules.
