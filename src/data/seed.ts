import { DAY_MS, RETENTION } from '../config/learning'
import { SKILLS } from '../content/curriculum'
import type {
  BugBankEntry,
  Explanation,
  Admin,
  AlmostReason,
  Assignment,
  Attempt,
  Challenge,
  ClassSection,
  DuplicateFlag,
  FeatureFlags,
  InviteCode,
  Outcome,
  Parent,
  School,
  SkillProgress,
  Student,
  Teacher,
} from '../domain/types'
import { createRng, type Rng } from '../engine/generators/core'
import { generateQuestion } from '../engine/generators/registry'
import { applyAttempt, newProgress, tiersForStage, xpFor } from '../engine/mastery'
import { generateNickname } from '../engine/nicknames'
import type { DataLayer } from './repos'

// All people below are fictional.

export const SCHOOL_ID = 'school-maple'
export const OTHER_SCHOOL_ID = 'school-lakeview'
export const DEMO_INVITE_CODE = 'K7Q2MX'

const FLAGS: FeatureFlags = {
  games: true,
  rankings: true,
  friendChallenges: true,
  parentPortal: true,
  diagnostics: true,
  elaSubject: false,
}

const FIRST = [
  'Avery', 'Jamie', 'Diego', 'Priya', 'Malik', 'Sofia', 'Ethan', 'Lena', 'Omar', 'Grace',
  'Kai', 'Nora', 'Theo', 'Isla', 'Mateo', 'Zara', 'Felix', 'Hana', 'Leo', 'Maya',
  'Ravi', 'Tess', 'Owen', 'Lucia', 'Sam', 'Iris', 'Ben', 'Ada', 'Cole', 'Rosa', 'Eli', 'June',
]
const LAST = [
  'Brooks', 'Brooks', 'Alvarez', 'Raman', 'Hughes', 'Moreno', 'Walsh', 'Fischer', 'Haddad', 'Kim',
  'Nakamura', 'Quinn', 'Larsen', 'Duarte', 'Ortiz', 'Ahmed', 'Novak', 'Sato', 'Park', 'Lindqvist',
  'Mehta', 'Calloway', 'Pruitt', 'Serrano', 'Whitfield', 'Ito', 'Marsh', 'Ferrell', 'Dunmore', 'Vega', 'Baird', 'Tamura',
]

function school(id: string, name: string): School {
  return {
    id,
    name,
    accountTier: 'school_license',
    featureFlags: FLAGS,
    settings: { defaultRankingScope: 'class', allowGlobalRankings: true },
  }
}

function teacher(
  id: string,
  directoryId: string | null,
  first: string,
  last: string,
  claimed: boolean,
  displayName: string | null,
  schoolId: string | null = SCHOOL_ID,
): Teacher {
  return {
    id,
    schoolId,
    directoryId,
    firstName: first,
    lastName: last,
    schoolEmail: `${first[0].toLowerCase()}${last.toLowerCase()}@${schoolId ? 'maplewood.example.edu' : 'mathclub.example.org'}`,
    displayName,
    claimed,
    accountTier: schoolId ? 'school_license' : 'teacher_pro',
  }
}

function section(id: string, sectionId: string, course: string, period: string, dirTeacher: string | null, teacherId: string | null, schoolId: string | null = SCHOOL_ID): ClassSection {
  return {
    id,
    schoolId,
    sectionId,
    courseName: course,
    subject: 'math',
    period,
    directoryTeacherId: dirTeacher,
    teacherId,
    defaultRankingScope: 'class',
  }
}

function student(
  i: number,
  schoolId: string | null,
  sectionIds: string[],
  rng: Rng,
  taken: Set<string>,
  t0: number,
  overrides: Partial<Student> = {},
): Student {
  const first = FIRST[i % FIRST.length]
  const last = LAST[i % LAST.length]
  const grade = 9 + (i % 4)
  const birthYear = new Date(t0).getFullYear() - (grade + 5)
  const nickname = generateNickname(rng, taken)
  taken.add(nickname)
  const sid = `S${String(1000 + i)}`
  const under13 = new Date(t0).getFullYear() - birthYear < 13
  return {
    id: `stu-${schoolId === OTHER_SCHOOL_ID ? 'lv' : 'mw'}-${i}`,
    schoolId,
    studentId: sid,
    firstName: first,
    lastName: last,
    grade,
    schoolEmail: `${first.toLowerCase()}.${last.toLowerCase()}${i}@students.${schoolId === OTHER_SCHOOL_ID ? 'lakeview' : 'maplewood'}.example.edu`,
    sectionIds,
    ownerTeacherId: null,
    guardianName: null,
    guardianEmail: null,
    birthYear,
    under13,
    consent: { grantedBy: under13 ? 'school' : 'school', grantedAt: t0 - 120 * DAY_MS, scope: ['practice', 'progress_tracking', 'rankings_nickname'] },
    visibility: { nickname: 'school', progress: 'teachers' },
    nickname,
    nicknameStatus: 'generated',
    pendingNickname: null,
    rankingOptIn: true,
    challengeOptIn: true,
    cardsSeen: [],
    diagnosticDone: false,
    ...overrides,
  }
}

const REASONS: AlmostReason[] = ['not_simplified', 'sign_error', 'wrong_variable', 'sign_error']

/** Simulates a practice history for one student on one skill. */
function simulateSkill(
  st: Student,
  skillId: string,
  ability: number,
  count: number,
  rng: Rng,
  t0: number,
  spanDays: number,
  out: Attempt[],
): SkillProgress {
  let progress = newProgress(st.id, skillId, 'math', t0 - spanDays * DAY_MS)
  const seen: Attempt[] = []
  for (let i = 0; i < count; i++) {
    const tiers = tiersForStage(progress.stage)
    const tier = tiers[i % tiers.length]
    const hardness = tier === 'basic' ? 0.1 : tier === 'standard' ? 0 : -0.12
    const r = rng.next()
    let outcome: Outcome
    let almostReason: AlmostReason | null = null
    if (r < ability + hardness) outcome = 'correct'
    else if (r < ability + hardness + (1 - ability) * 0.45 && tier !== 'conceptual') {
      almostReason = rng.pick(REASONS)
      outcome = rng.next() < 0.55 ? 'almost_retry_correct' : 'almost_retry_incorrect'
    } else outcome = 'incorrect'
    const at = t0 - spanDays * DAY_MS + Math.floor(((i + 1) / (count + 1)) * spanDays * DAY_MS)
    const a: Attempt = {
      id: `seed-${st.id}-${skillId}-${i}`,
      studentId: st.id,
      skillId,
      subject: 'math',
      questionId: `seed-q-${i}`,
      tier,
      outcome,
      almostReason,
      xp: xpFor(tier, outcome),
      context: 'practice',
      at,
      ...(tier === 'conceptual' && i % 2 === 0 ? { itemKind: 'explain' as const } : {}),
    }
    seen.push(a)
    out.push(a)
    progress = applyAttempt(progress, a, seen, at).progress
  }
  return progress
}

export async function seedDemoData(data: DataLayer, t0: number): Promise<void> {
  const rng = createRng(20261210)
  const taken = new Set<string>()

  const schools = [school(SCHOOL_ID, 'Maplewood High School'), school(OTHER_SCHOOL_ID, 'Lakeview Academy')]

  const admins: Admin[] = [
    { id: 'admin-1', schoolId: SCHOOL_ID, displayName: 'Dr. Ellis Harmon', auth: { email: 'eharmon@maplewood.example.edu', authProvider: 'demo' } },
  ]

  const teachers: Teacher[] = [
    teacher('tch-rivera', 'T-1001', 'Carmen', 'Rivera', true, 'Ms. Rivera'),
    teacher('tch-chen', 'T-1002', 'Wesley', 'Chen', true, 'Mr. Chen'),
    // Pre-loaded by the admin but has not signed in yet: use this for the claim flow.
    teacher('tch-patel', 'T-1003', 'Anika', 'Patel', false, null),
    // Independent teacher, not attached to a school.
    teacher('tch-okafor', null, 'Daniel', 'Okafor', true, 'Mr. Okafor', null),
  ]

  const sections: ClassSection[] = [
    section('sec-alg1-p1', 'ALG1-P1', 'Algebra 1', '1', 'T-1001', 'tch-rivera'),
    section('sec-alg1-p3', 'ALG1-P3', 'Algebra 1', '3', 'T-1001', 'tch-rivera'),
    section('sec-found-p2', 'MF-P2', 'Math Foundations', '2', 'T-1002', 'tch-chen'),
    section('sec-prealg-p5', 'PRE-P5', 'Pre-Algebra Review', '5', 'T-1003', null),
    section('sec-club', 'CLUB-SAT', 'Saturday Math Club', 'Sat', null, 'tch-okafor', null),
  ]

  const sectionCycle = ['sec-alg1-p1', 'sec-alg1-p3', 'sec-found-p2', 'sec-prealg-p5']
  const students: Student[] = []
  for (let i = 0; i < 26; i++) {
    const sec = i === 0 ? 'sec-alg1-p1' : i === 1 ? 'sec-found-p2' : sectionCycle[i % 4]
    students.push(student(i, SCHOOL_ID, [sec], rng, taken, t0))
  }
  // One grade-9 student under 13 (school consents on the parent's behalf under COPPA).
  students[8] = { ...students[8], grade: 9, birthYear: new Date(t0).getFullYear() - 12, under13: true }
  // A pending custom nickname for the teacher to approve.
  students[4] = { ...students[4], pendingNickname: 'MathOtter', nicknameStatus: 'pending' }
  // Two students opted out of rankings / challenges.
  students[6] = { ...students[6], rankingOptIn: false, challengeOptIn: false }
  students[13] = { ...students[13], challengeOptIn: false }
  // Avery has seen a few reference cards and done the diagnostic.
  students[0] = { ...students[0], cardsSeen: ['mul-whole', 'simp-like', 'frac-simplify'], diagnosticDone: true, guardianName: 'Morgan Brooks' }
  students[1] = { ...students[1], guardianName: 'Morgan Brooks' }

  // Independent teacher's own roster (club). One student is also in the school directory.
  const clubStudents: Student[] = [26, 27].map((i) => ({
    ...student(i, null, ['sec-club'], rng, taken, t0),
    id: `stu-club-${i}`,
    ownerTeacherId: 'tch-okafor',
    rankingOptIn: false,
    challengeOptIn: false,
    consent: { grantedBy: 'parent' as const, grantedAt: t0 - 30 * DAY_MS, scope: ['practice', 'progress_tracking'] },
  }))
  // The club roster overlaps with the school directory: same school email as a Maplewood student.
  clubStudents[1] = { ...clubStudents[1], firstName: students[10].firstName, lastName: students[10].lastName, schoolEmail: students[10].schoolEmail, studentId: students[10].studentId }
  const duplicates: DuplicateFlag[] = [
    { id: 'dup-1', teacherId: 'tch-okafor', rosterStudentId: clubStudents[1].id, existingStudentId: students[10].id, matchedBy: 'school_email', status: 'open' },
  ]

  const lakeview: Student[] = Array.from({ length: 8 }, (_, k) => student(28 + k, OTHER_SCHOOL_ID, [], rng, taken, t0))

  const allStudents = [...students, ...clubStudents, ...lakeview]
  const attempts: Attempt[] = []
  const progress: SkillProgress[] = []

  allStudents.forEach((st, idx) => {
    const ability = 0.35 + rng.next() * 0.6
    const skillCount = idx === 0 ? 6 : 1 + Math.floor(rng.next() * 7)
    const ordered = SKILLS.slice(0, skillCount)
    const averyCounts = [26, 14, 12, 10, 8, 6]
    for (const [k, sk] of ordered.entries()) {
      const count = idx === 0 ? averyCounts[k] : 4 + Math.floor(rng.next() * 22)
      progress.push(simulateSkill(st, sk.id, idx === 0 ? 0.93 : ability, count, rng, t0, 6 + Math.floor(rng.next() * 50), attempts))
    }
  })

  // Avery: Locked Mastery on Multiply whole numbers, Mastered on Combine like terms (retention due in 4 days).
  const avery = students[0]
  const set = (skillId: string, patch: Partial<SkillProgress>) => {
    const i = progress.findIndex((p) => p.studentId === avery.id && p.skillId === skillId)
    const base = i >= 0 ? progress[i] : newProgress(avery.id, skillId, 'math', t0)
    const next = { ...base, ...patch }
    if (i >= 0) progress[i] = next
    else progress.push(next)
  }
  const lockedMasteredAt = t0 - 50 * DAY_MS
  set('mul-whole', {
    stage: 'locked',
    xp: Math.max(420, progress.find((p) => p.studentId === avery.id && p.skillId === 'mul-whole')?.xp ?? 0),
    masteredAt: lockedMasteredAt,
    lockedAt: lockedMasteredAt + RETENTION.delayDays * DAY_MS,
    retentionDueAt: null,
    retention: [{ at: lockedMasteredAt + RETENTION.delayDays * DAY_MS, passed: true }],
  })
  const simpMasteredAt = t0 - 26 * DAY_MS
  set('simp-like', {
    stage: 'mastered',
    xp: Math.max(360, progress.find((p) => p.studentId === avery.id && p.skillId === 'simp-like')?.xp ?? 0),
    masteredAt: simpMasteredAt,
    retentionDueAt: simpMasteredAt + RETENTION.delayDays * DAY_MS,
    lockedAt: null,
    retention: [],
  })
  // Diego: a retention check that is already due, to try without advancing the clock.
  const diego = students[2]
  const diegoAt = t0 - 33 * DAY_MS
  const di = progress.findIndex((p) => p.studentId === diego.id && p.skillId === 'mul-whole')
  if (di >= 0)
    progress[di] = { ...progress[di], stage: 'mastered', xp: Math.max(progress[di].xp, 320), masteredAt: diegoAt, retentionDueAt: diegoAt + RETENTION.delayDays * DAY_MS }

  const parents: Parent[] = [
    { id: 'parent-brooks', displayName: 'Morgan Brooks', auth: { email: 'morgan.brooks@example.com', authProvider: 'demo' }, linkedStudentIds: [students[0].id, students[1].id] },
    { id: 'parent-new', displayName: 'Riley Kim (not linked yet)', auth: { email: 'riley.kim@example.com', authProvider: 'demo' }, linkedStudentIds: [] },
  ]

  const invites: InviteCode[] = [
    { code: DEMO_INVITE_CODE, studentId: students[9].id, createdBy: 'tch-chen', createdAt: t0, expiresAt: t0 + 7 * DAY_MS, usedBy: null, usedAt: null },
  ]

  const assignments: Assignment[] = [
    { id: 'asg-1', sectionId: 'sec-alg1-p1', subject: 'math', title: 'Like terms warm-up', skillIds: ['simp-like'], dueAt: t0 + 3 * DAY_MS, createdBy: 'tch-rivera', createdAt: t0 - 2 * DAY_MS, targetCorrect: 5 },
    { id: 'asg-2', sectionId: 'sec-alg1-p1', subject: 'math', title: 'Distribute & factor', skillIds: ['simp-distribute', 'fact-gcf'], dueAt: t0 + 8 * DAY_MS, createdBy: 'tch-rivera', createdAt: t0 - DAY_MS, targetCorrect: 5 },
    { id: 'asg-3', sectionId: 'sec-found-p2', subject: 'math', title: 'Integer review', skillIds: ['neg-addsub', 'neg-muldiv'], dueAt: t0 + DAY_MS, createdBy: 'tch-chen', createdAt: t0 - 5 * DAY_MS, targetCorrect: 5 },
    { id: 'asg-4', sectionId: 'sec-found-p2', subject: 'math', title: 'Fractions check-in', skillIds: ['frac-simplify'], dueAt: t0 - 2 * DAY_MS, createdBy: 'tch-chen', createdAt: t0 - 9 * DAY_MS, targetCorrect: 4 },
  ]

  const challenges: Challenge[] = [
    { id: 'chl-1', subject: 'math', mode: 'beat', skillId: 'neg-addsub', challengerId: students[4].id, opponentId: students[0].id, challengerScore: 4, opponentScore: null, status: 'pending', createdAt: t0 - DAY_MS },
  ]

  await data.schools.bulkPut(schools)
  await data.admins.bulkPut(admins)
  await data.teachers.bulkPut(teachers)
  await data.sections.bulkPut(sections)
  await data.students.bulkPut(allStudents)
  await data.parents.bulkPut(parents)
  await data.invites.bulkPut(invites)
  await data.attempts.bulkPut(attempts)
  await data.progress.bulkPut(progress)
  await data.assignments.bulkPut(assignments)
  await data.challenges.bulkPut(challenges)
  await data.duplicates.bulkPut(duplicates)

  // Round 2 demo content (all fictional): a few Bug Bank items for Avery and
  // "explain it simply" answers waiting in Ms. Rivera's review queue.
  const bugRng = createRng(1210)
  // Use each question's own predicted mistake so the stored answer matches the question.
  const bugs: BugBankEntry[] = []
  for (const [i, skillId] of ['neg-addsub', 'simp-distribute', 'frac-addsub', 'mul-decimal', 'eq-two-step', 'simp-distribute'].entries()) {
    for (let tries = 0; tries < 20; tries++) {
      const question = generateQuestion(skillId, 'standard', bugRng)
      const m = question.mistakes?.[0]
      if (!m) continue
      bugs.push({
        id: `seed-bug-${i}`,
        studentId: avery.id,
        skillId,
        subject: 'math',
        tag: m.tag,
        question: { ...question, id: `review-seed-${i}` },
        studentAnswer: m.latex,
        at: t0 - (i % 3) * DAY_MS - (i + 1) * 3600000,
        resolved: false,
        reviewCount: 0,
      })
      break
    }
  }
  const explanations: Explanation[] = [
    {
      studentId: students[4].id,
      skillId: 'frac-addsub',
      prompt: 'Which is the simplest correct way to explain why we need a common denominator?',
      text: 'You can only add pieces that are the same size. So first you cut both pizzas into the same size slices, then you count the slices.',
    },
    {
      studentId: students[8].id,
      skillId: 'neg-addsub',
      prompt: 'Which is the simplest correct way to explain subtracting a negative?',
      text: 'Taking away a debt is like getting money.',
    },
  ].map((e, i) => ({
    ...e,
    id: `seed-exp-${i}`,
    subject: 'math' as const,
    at: t0 - (i + 1) * 5 * 3600000,
    status: 'new' as const,
    teacherRating: null,
    teacherNote: null,
    autoScore: null,
    autoFeedback: null,
  }))
  await data.bugBank.bulkPut(bugs)
  await data.explanations.bulkPut(explanations)
}
