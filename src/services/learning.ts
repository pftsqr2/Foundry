import { SKILLS, skillById } from '../content/curriculum'
import { data } from '../data'
import type {
  AlmostReason,
  Assignment,
  Attempt,
  AttemptContext,
  MisconceptionTag,
  MasteryStage,
  Outcome,
  Question,
  SkillProgress,
  Student,
} from '../domain/types'
import {
  applyAttempt,
  applyPlacement,
  applyRetention,
  isCorrectOutcome,
  isRetentionDue,
  levelForXp,
  newProgress,
  stageRank,
  xpFor,
} from '../engine/mastery'
import { RECOVERY_BONUS_XP, SOLO_BONUS_XP } from '../config/learning'
import { now } from '../lib/clock'
import { addToBugBank, reviewBugEntry } from './bugBank'
import { uid } from '../lib/id'

export interface StudentOverview {
  student: Student
  progress: Map<string, SkillProgress>
  totalXp: number
  attempts: Attempt[]
}

export async function getStudentOverview(studentId: string): Promise<StudentOverview | undefined> {
  const student = await data.students.get(studentId)
  if (!student) return undefined
  const [progress, attempts] = await Promise.all([data.progress.forStudent(studentId), data.attempts.forStudent(studentId)])
  const map = new Map(progress.map((p) => [p.skillId, p]))
  const totalXp = progress.reduce((s, p) => s + p.xp, 0)
  return { student, progress: map, totalXp, attempts }
}

export function stageOf(progress: Map<string, SkillProgress>, skillId: string): MasteryStage {
  return progress.get(skillId)?.stage ?? 'not_started'
}

/** Correct answers per skill since the assignment was created. */
export function assignmentProgress(a: Assignment, attempts: Attempt[]): { perSkill: Record<string, number>; done: boolean; pct: number } {
  const perSkill: Record<string, number> = {}
  for (const k of a.skillIds) perSkill[k] = 0
  for (const at of attempts) {
    if (at.at >= a.createdAt && at.skillId in perSkill && isCorrectOutcome(at.outcome)) perSkill[at.skillId]++
  }
  const total = a.skillIds.length * a.targetCorrect
  const got = a.skillIds.reduce((s, k) => s + Math.min(perSkill[k], a.targetCorrect), 0)
  return { perSkill, done: got >= total, pct: total ? got / total : 1 }
}

export interface Recommendation {
  skillId: string
  reason: string
  kind: 'retention' | 'assignment' | 'review' | 'continue' | 'new'
}

/** Picks the most useful next skill for a student. */
export function recommendNext(progress: Map<string, SkillProgress>, assignments: Assignment[], attempts: Attempt[], t = now()): Recommendation | null {
  for (const p of progress.values()) {
    if (isRetentionDue(p, t)) return { skillId: p.skillId, reason: 'Your 30-day mastery check is ready.', kind: 'retention' }
  }
  const open = assignments
    .filter((a) => !assignmentProgress(a, attempts).done)
    .sort((a, b) => a.dueAt - b.dueAt)
  for (const a of open) {
    const prog = assignmentProgress(a, attempts)
    const skill = a.skillIds.find((k) => prog.perSkill[k] < a.targetCorrect)
    if (skill) return { skillId: skill, reason: `Assigned: ${a.title}`, kind: 'assignment' }
  }
  for (const p of progress.values()) {
    if (p.reviewRecommended) return { skillId: p.skillId, reason: 'A quick review will help this skill stick.', kind: 'review' }
  }
  const inProgress = SKILLS.filter((k) => {
    const st = stageOf(progress, k.id)
    return st !== 'not_started' && stageRank(st) < stageRank('proficient')
  })
  if (inProgress.length) return { skillId: inProgress[0].id, reason: 'Keep building this skill toward Proficient.', kind: 'continue' }
  const next = SKILLS.find((k) => stageOf(progress, k.id) === 'not_started')
  if (next) return { skillId: next.id, reason: 'Start something new.', kind: 'new' }
  return null
}

export interface AnswerResult {
  soloBonus: boolean
  attempt: Attempt
  progress: SkillProgress
  stageUp: boolean
  previousStage: MasteryStage
  levelBefore: number
  levelAfter: number
}

export function outcomeFor(first: 'correct' | 'almost' | 'incorrect', retryCorrect?: boolean): Outcome {
  if (first === 'correct') return 'correct'
  if (first === 'incorrect') return 'incorrect'
  return retryCorrect ? 'almost_retry_correct' : 'almost_retry_incorrect'
}

/** Records a graded answer, updates XP and mastery. */
export async function recordAnswer(input: {
  studentId: string
  question: Pick<Question, 'id' | 'skillId' | 'subject' | 'tier'> & Partial<Question>
  outcome: Outcome
  almostReason?: AlmostReason | null
  context: AttemptContext
  hintsUsed?: number
  misconception?: MisconceptionTag | null
  studentAnswer?: string
  recovery?: boolean
  /** Set when replaying a Bug Bank item. */
  bugEntryId?: string
}): Promise<AnswerResult> {
  const t = now()
  const { studentId, question } = input
  const allProgress = await data.progress.forStudent(studentId)
  const levelBefore = levelForXp(allProgress.reduce((s, p) => s + p.xp, 0)).level
  const attempt: Attempt = {
    id: uid('att'),
    studentId,
    skillId: question.skillId,
    subject: question.subject,
    questionId: question.id,
    tier: question.tier,
    outcome: input.outcome,
    almostReason: input.almostReason ?? null,
    xp: 0,
    context: input.context,
    at: t,
    hintsUsed: input.hintsUsed ?? 0,
    misconception: input.misconception ?? null,
    ...(question.itemKind ? { itemKind: question.itemKind } : {}),
    ...(input.recovery ? { recovery: true } : {}),
  }
  const base = xpFor(question.tier, input.outcome, input.context)
  const solo = input.outcome === 'correct' && (input.hintsUsed ?? 0) === 0 && (input.context === 'practice' || input.context === 'assignment') && !input.recovery
  const bonus = solo ? SOLO_BONUS_XP : input.recovery && input.outcome === 'correct' ? RECOVERY_BONUS_XP : 0
  attempt.xp = base + bonus
  attempt.bonusXp = bonus
  await data.attempts.put(attempt)
  const current = allProgress.find((p) => p.skillId === question.skillId) ?? newProgress(studentId, question.skillId, question.subject, t)
  const skillAttempts = (await data.attempts.forSkill(studentId, question.skillId)).filter((a) => a.context !== 'diagnostic')
  const res = applyAttempt(current, attempt, skillAttempts, t)
  await data.progress.put(res.progress)
  if (input.bugEntryId) await reviewBugEntry(input.bugEntryId, isCorrectOutcome(input.outcome))
  else if (input.outcome !== 'correct' && BUG_BANK_CONTEXTS.includes(input.context) && isFullQuestion(question))
    await addToBugBank(studentId, question, input.misconception ?? 'other', input.studentAnswer ?? '', t)
  const totalAfter = allProgress.filter((p) => p.skillId !== question.skillId).reduce((s, p) => s + p.xp, 0) + res.progress.xp
  return {
    soloBonus: solo,
    attempt,
    progress: res.progress,
    stageUp: res.stageUp,
    previousStage: res.previousStage,
    levelBefore,
    levelAfter: levelForXp(totalAfter).level,
  }
}

export async function markCardSeen(studentId: string, skillId: string) {
  const s = await data.students.get(studentId)
  if (!s || s.cardsSeen.includes(skillId)) return
  await data.students.put({ ...s, cardsSeen: [...s.cardsSeen, skillId] })
}

export async function placeFromDiagnostic(studentId: string, placements: Record<string, MasteryStage>) {
  const t = now()
  for (const [skillId, stage] of Object.entries(placements)) {
    const skill = skillById(skillId)
    if (!skill) continue
    const p = (await data.progress.get(`${studentId}:${skillId}`)) ?? newProgress(studentId, skillId, skill.subject, t)
    await data.progress.put(applyPlacement(p, stage, t))
  }
  const s = await data.students.get(studentId)
  if (s) await data.students.put({ ...s, diagnosticDone: true })
}

export async function completeRetention(studentId: string, skillId: string, correct: number): Promise<SkillProgress> {
  const p = await data.progress.get(`${studentId}:${skillId}`)
  if (!p) throw new Error('No progress for skill')
  const next = applyRetention(p, correct, now())
  await data.progress.put(next)
  return next
}

export async function assignmentsForStudent(student: Student): Promise<Assignment[]> {
  if (!student.sectionIds.length) return []
  return data.assignments.bySections(student.sectionIds)
}

const BUG_BANK_CONTEXTS: AttemptContext[] = ['practice', 'assignment', 'retention']

function isFullQuestion(q: Partial<Question>): q is Question {
  return !!q.prompt && !!q.answer && !!q.solution
}
