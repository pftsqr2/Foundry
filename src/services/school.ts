import { DAY_MS } from '../config/learning'
import { SKILLS } from '../content/curriculum'
import { data } from '../data'
import type {
  MisconceptionTag,
  AlmostReason,
  Assignment,
  Attempt,
  AuditLogEntry,
  ClassSection,
  DuplicateFlag,
  MasteryStage,
  RankingScope,
  Role,
  SkillProgress,
  Student,
  Subject,
  Teacher,
} from '../domain/types'
import type { RosterKind } from '../engine/csv'
import { createRng, randomSeed } from '../engine/generators/core'
import { INVITE_MESSAGES, generateInviteCode, newInvite, normaliseCode, validateInvite } from '../engine/invites'
import { isCorrectOutcome } from '../engine/mastery'
import { generateNickname } from '../engine/nicknames'
import { now } from '../lib/clock'
import { uid } from '../lib/id'

// ---------------------------------------------------------------- access (FERPA-style scoping)

/** Teachers see only students in sections they teach, plus their own independent roster. */
export async function teacherStudents(teacherId: string): Promise<Student[]> {
  const sections = await data.sections.byTeacher(teacherId)
  const lists = await Promise.all(sections.map((s) => data.students.bySection(s.id)))
  const owned = await data.students.byOwnerTeacher(teacherId)
  const map = new Map<string, Student>()
  for (const s of [...lists.flat(), ...owned]) map.set(s.id, s)
  return [...map.values()]
}

export async function canView(role: Role, actorId: string, studentId: string): Promise<boolean> {
  const s = await data.students.get(studentId)
  if (!s) return false
  if (role === 'student') return actorId === studentId
  if (role === 'parent') return !!(await data.parents.get(actorId))?.linkedStudentIds.includes(studentId)
  if (role === 'admin') return (await data.admins.get(actorId))?.schoolId === s.schoolId && s.schoolId !== null
  return (await teacherStudents(actorId)).some((x) => x.id === studentId)
}

/** Audit-log stub: who viewed or changed what. */
export async function audit(actorId: string, actorRole: Role, action: AuditLogEntry['action'], targetType: AuditLogEntry['targetType'], targetId: string) {
  await data.audit.put({ id: uid('aud'), actorId, actorRole, action, targetType, targetId, at: now() })
}

// ---------------------------------------------------------------- teacher claim flow

export async function findClaimableTeacher(email: string): Promise<{ teacher: Teacher; sections: ClassSection[] } | null> {
  const t = await data.teachers.byEmail(email)
  if (!t || !t.schoolId || !t.directoryId) return null
  const sections = (await data.sections.bySchool(t.schoolId)).filter((s) => s.directoryTeacherId === t.directoryId)
  return { teacher: t, sections }
}

export async function claimTeacher(teacherId: string, displayName: string, sectionIds: string[]) {
  const t = await data.teachers.get(teacherId)
  if (!t) throw new Error('Teacher not found')
  await data.teachers.put({ ...t, displayName: displayName.trim(), claimed: true })
  for (const id of sectionIds) {
    const s = await data.sections.get(id)
    if (s && s.directoryTeacherId === t.directoryId) await data.sections.put({ ...s, teacherId })
  }
}

// ---------------------------------------------------------------- admin CSV import

export interface ImportSummary {
  created: number
  updated: number
  skipped: { key: string; reason: string }[]
}

export async function importDirectory(kind: RosterKind, rows: Record<string, string>[], schoolId: string): Promise<ImportSummary> {
  const summary: ImportSummary = { created: 0, updated: 0, skipped: [] }
  const t0 = now()
  if (kind === 'teachers') {
    const existing = await data.teachers.bySchool(schoolId)
    for (const r of rows) {
      const match = existing.find((t) => t.directoryId === r.teacher_id || t.schoolEmail.toLowerCase() === r.school_email.toLowerCase())
      if (match) {
        await data.teachers.put({ ...match, directoryId: r.teacher_id, firstName: r.first_name, lastName: r.last_name, schoolEmail: r.school_email })
        summary.updated++
      } else {
        await data.teachers.put({
          id: uid('tch'),
          schoolId,
          directoryId: r.teacher_id,
          firstName: r.first_name,
          lastName: r.last_name,
          schoolEmail: r.school_email,
          displayName: null,
          claimed: false,
          accountTier: 'school_license',
        })
        summary.created++
      }
    }
  } else if (kind === 'sections') {
    const existing = await data.sections.bySchool(schoolId)
    const teachers = await data.teachers.bySchool(schoolId)
    for (const r of rows) {
      const owner = teachers.find((t) => t.directoryId === r.teacher_id)
      const match = existing.find((s) => s.sectionId === r.section_id)
      const base: ClassSection = match ?? {
        id: uid('sec'),
        schoolId,
        sectionId: r.section_id,
        courseName: '',
        subject: 'math',
        period: '',
        directoryTeacherId: null,
        teacherId: null,
        defaultRankingScope: 'class',
      }
      await data.sections.put({
        ...base,
        courseName: r.course_name,
        subject: r.subject.toLowerCase() as Subject,
        period: r.period,
        directoryTeacherId: r.teacher_id,
        // Only link to an app teacher who has claimed their account.
        teacherId: owner?.claimed ? owner.id : base.teacherId,
      })
      if (!owner) summary.skipped.push({ key: r.section_id, reason: `Imported; teacher ${r.teacher_id} is not in the directory yet` })
      if (match) summary.updated++
      else summary.created++
    }
  } else {
    const sections = await data.sections.bySchool(schoolId)
    const existing = await data.students.bySchool(schoolId)
    const rng = createRng(randomSeed())
    const taken = new Set((await data.students.list()).map((s) => s.nickname))
    for (const r of rows) {
      const sec = sections.find((s) => s.sectionId === r.section_id)
      if (!sec) {
        summary.skipped.push({ key: r.student_id, reason: `Section ${r.section_id} not found. Import sections first.` })
        continue
      }
      const gradeNum = r.grade.toUpperCase() === 'K' ? 0 : Number(r.grade)
      const match = existing.find((s) => s.studentId === r.student_id)
      if (match) {
        await data.students.put({
          ...match,
          firstName: r.first_name,
          lastName: r.last_name,
          grade: gradeNum,
          schoolEmail: r.school_email,
          sectionIds: [...new Set([...match.sectionIds, sec.id])],
          guardianName: r.guardian_name || match.guardianName,
          guardianEmail: r.guardian_email || match.guardianEmail,
        })
        summary.updated++
        continue
      }
      // Birth year is not in the roster: estimate from grade and flag possible under-13s for consent.
      const birthYear = new Date(t0).getFullYear() - (gradeNum + 6)
      const under13 = gradeNum <= 7
      const nickname = generateNickname(rng, taken)
      taken.add(nickname)
      await data.students.put({
        id: uid('stu'),
        schoolId,
        studentId: r.student_id,
        firstName: r.first_name,
        lastName: r.last_name,
        grade: gradeNum,
        schoolEmail: r.school_email,
        sectionIds: [sec.id],
        ownerTeacherId: null,
        guardianName: r.guardian_name || null,
        guardianEmail: r.guardian_email || null,
        birthYear,
        under13,
        consent: { grantedBy: 'school', grantedAt: t0, scope: ['practice', 'progress_tracking', 'rankings_nickname'] },
        visibility: { nickname: 'school', progress: 'teachers' },
        nickname,
        nicknameStatus: 'generated',
        pendingNickname: null,
        rankingOptIn: true,
        challengeOptIn: false,
        cardsSeen: [],
        diagnosticDone: false,
      })
      summary.created++
    }
  }
  return summary
}

// ---------------------------------------------------------------- independent teacher roster

export async function importTeacherRoster(teacherId: string, rows: Record<string, string>[], courseName: string): Promise<{ created: number; flagged: number; sectionId: string }> {
  const t0 = now()
  const sectionId = uid('sec')
  await data.sections.put({
    id: sectionId,
    schoolId: null,
    sectionId: courseName.replace(/\s+/g, '-').toUpperCase().slice(0, 16),
    courseName,
    subject: 'math',
    period: '',
    directoryTeacherId: null,
    teacherId,
    defaultRankingScope: 'class',
  })
  const schoolStudents = (await data.students.list()).filter((s) => s.schoolId !== null)
  const rng = createRng(randomSeed())
  const taken = new Set((await data.students.list()).map((s) => s.nickname))
  let created = 0
  let flagged = 0
  for (const r of rows) {
    const gradeNum = r.grade.toUpperCase() === 'K' ? 0 : Number(r.grade)
    const nickname = generateNickname(rng, taken)
    taken.add(nickname)
    const s: Student = {
      id: uid('stu'),
      schoolId: null,
      studentId: r.student_id,
      firstName: r.first_name,
      lastName: r.last_name,
      grade: gradeNum,
      schoolEmail: r.school_email,
      sectionIds: [sectionId],
      ownerTeacherId: teacherId,
      guardianName: r.guardian_name || null,
      guardianEmail: r.guardian_email || null,
      birthYear: new Date(t0).getFullYear() - (gradeNum + 6),
      under13: gradeNum <= 7,
      consent: { grantedBy: 'parent', grantedAt: t0, scope: ['practice', 'progress_tracking'] },
      visibility: { nickname: 'class', progress: 'teachers' },
      nickname,
      nicknameStatus: 'generated',
      pendingNickname: null,
      rankingOptIn: false,
      challengeOptIn: false,
      cardsSeen: [],
      diagnosticDone: false,
    }
    await data.students.put(s)
    created++
    // Overlap with school data: flag for the teacher instead of auto-merging.
    const byEmail = schoolStudents.find((x) => x.schoolEmail.toLowerCase() === s.schoolEmail.toLowerCase())
    const byId = schoolStudents.find((x) => x.studentId === s.studentId)
    const match = byEmail ?? byId
    if (match) {
      await data.duplicates.put({
        id: uid('dup'),
        teacherId,
        rosterStudentId: s.id,
        existingStudentId: match.id,
        matchedBy: byEmail ? 'school_email' : 'student_id',
        status: 'open',
      })
      flagged++
    }
  }
  return { created, flagged, sectionId }
}

/** Merge: the school record is kept; it joins the teacher's section and the roster copy's history moves over. */
export async function resolveDuplicate(flag: DuplicateFlag, action: 'merge' | 'keep', actorId: string) {
  if (action === 'keep') {
    await data.duplicates.put({ ...flag, status: 'kept_separate' })
    return
  }
  const [copy, existing] = await Promise.all([data.students.get(flag.rosterStudentId), data.students.get(flag.existingStudentId)])
  if (!copy || !existing) return
  await data.students.put({ ...existing, sectionIds: [...new Set([...existing.sectionIds, ...copy.sectionIds])] })
  const attempts = await data.attempts.forStudent(copy.id)
  await data.attempts.bulkPut(attempts.map((a) => ({ ...a, studentId: existing.id })))
  await data.students.delete(copy.id)
  await data.duplicates.put({ ...flag, status: 'merged' })
  await audit(actorId, 'teacher', 'merge_student', 'student', existing.id)
}

// ---------------------------------------------------------------- assignments, settings, nicknames

export async function createAssignment(a: Omit<Assignment, 'id' | 'createdAt'>) {
  await data.assignments.put({ ...a, id: uid('asg'), createdAt: now() })
}

export async function setSectionRankingDefault(sectionId: string, scope: RankingScope) {
  const s = await data.sections.get(sectionId)
  if (s) await data.sections.put({ ...s, defaultRankingScope: scope })
}

export async function decideNickname(studentId: string, approve: boolean) {
  const s = await data.students.get(studentId)
  if (!s || !s.pendingNickname) return
  await data.students.put(
    approve
      ? { ...s, nickname: s.pendingNickname, pendingNickname: null, nicknameStatus: 'approved' }
      : { ...s, pendingNickname: null, nicknameStatus: s.nicknameStatus === 'pending' ? 'generated' : s.nicknameStatus },
  )
}

// ---------------------------------------------------------------- invite codes

export async function createInvite(studentId: string, createdBy: string): Promise<string> {
  const taken = new Set((await data.invites.list()).map((i) => i.code))
  const code = generateInviteCode(createRng(randomSeed()), taken)
  await data.invites.put(newInvite(code, studentId, createdBy, now()))
  return code
}

export async function redeemInvite(parentId: string, input: string): Promise<{ ok: true; student: Student } | { ok: false; message: string }> {
  const code = normaliseCode(input)
  const invite = await data.invites.get(code)
  const problem = validateInvite(invite, now())
  if (problem || !invite) return { ok: false, message: INVITE_MESSAGES[problem ?? 'not_found'] }
  const [parent, student] = await Promise.all([data.parents.get(parentId), data.students.get(invite.studentId)])
  if (!parent || !student) return { ok: false, message: INVITE_MESSAGES.not_found }
  await data.invites.put({ ...invite, usedBy: parentId, usedAt: now() })
  await data.parents.put({ ...parent, linkedStudentIds: [...new Set([...parent.linkedStudentIds, student.id])] })
  await audit(parentId, 'parent', 'link_parent', 'student', student.id)
  return { ok: true, student }
}

// ---------------------------------------------------------------- analytics

export interface SkillErrorStats {
  skillId: string
  total: number
  correct: number
  almostRetryCorrect: number
  almostRetryIncorrect: number
  incorrect: number
  reasons: Record<AlmostReason, number>
  /** Misconception tags on misses and near-misses (from the Bug Bank classifier). */
  misconceptions: Partial<Record<MisconceptionTag, number>>
}

export function errorBreakdown(attempts: Attempt[]): SkillErrorStats[] {
  const by = new Map<string, SkillErrorStats>()
  for (const a of attempts) {
    if (a.context === 'diagnostic') continue
    let s = by.get(a.skillId)
    if (!s) {
      s = { skillId: a.skillId, total: 0, correct: 0, almostRetryCorrect: 0, almostRetryIncorrect: 0, incorrect: 0, reasons: { not_simplified: 0, wrong_variable: 0, sign_error: 0, wrong_form: 0 }, misconceptions: {} }
      by.set(a.skillId, s)
    }
    s.total++
    if (a.outcome === 'correct') s.correct++
    else if (a.outcome === 'almost_retry_correct') s.almostRetryCorrect++
    else if (a.outcome === 'almost_retry_incorrect') s.almostRetryIncorrect++
    else s.incorrect++
    if (a.almostReason) s.reasons[a.almostReason]++
    if (a.misconception) s.misconceptions[a.misconception] = (s.misconceptions[a.misconception] ?? 0) + 1
  }
  const order = new Map(SKILLS.map((k, i) => [k.id, i]))
  return [...by.values()].sort((a, b) => (order.get(a.skillId) ?? 99) - (order.get(b.skillId) ?? 99))
}

export function stageDistribution(progress: SkillProgress[], studentCount: number): Record<string, Record<MasteryStage, number>> {
  const out: Record<string, Record<MasteryStage, number>> = {}
  for (const k of SKILLS) {
    out[k.id] = { not_started: studentCount, attempted: 0, familiar: 0, proficient: 0, mastered: 0, locked: 0 }
  }
  for (const p of progress) {
    const row = out[p.skillId]
    if (!row || p.stage === 'not_started') continue
    row[p.stage]++
    row.not_started--
  }
  return out
}

export function weeklyXp(attempts: Attempt[], t = now()): number {
  return attempts.filter((a) => a.at > t - 7 * DAY_MS).reduce((s, a) => s + a.xp, 0)
}

export function accuracy(attempts: Attempt[]): number | null {
  const graded = attempts.filter((a) => a.context !== 'diagnostic')
  if (!graded.length) return null
  return graded.filter((a) => isCorrectOutcome(a.outcome)).length / graded.length
}

export async function updateSchoolSettings(schoolId: string, patch: { defaultRankingScope?: RankingScope; allowGlobalRankings?: boolean }) {
  const s = await data.schools.get(schoolId)
  if (!s) return
  await data.schools.put({ ...s, settings: { ...s.settings, ...patch } })
}
