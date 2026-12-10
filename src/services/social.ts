import { DAY_MS } from '../config/learning'
import { data } from '../data'
import type { Challenge, RankingScope, Student, Subject } from '../domain/types'
import { buildLeaderboard, type Leaderboard } from '../engine/rankings'
import { now } from '../lib/clock'
import { uid } from '../lib/id'

/** XP gained in the last 7 days: an effort-friendly metric (not accuracy). */
function weekXp(attempts: { studentId: string; at: number; xp: number; subject: Subject }[], subject: Subject, t: number) {
  const m = new Map<string, number>()
  for (const a of attempts) if (a.subject === subject && a.at > t - 7 * DAY_MS) m.set(a.studentId, (m.get(a.studentId) ?? 0) + a.xp)
  return m
}

export async function leaderboardFor(viewer: Student, scope: Exclude<RankingScope, 'individual'>, subject: Subject, sectionId?: string): Promise<Leaderboard> {
  let pool: Student[]
  if (scope === 'class') {
    const sec = sectionId ?? viewer.sectionIds[0]
    pool = sec ? await data.students.bySection(sec) : [viewer]
  } else if (scope === 'school') {
    pool = viewer.schoolId ? await data.students.bySchool(viewer.schoolId) : [viewer]
  } else {
    const schools = (await data.schools.list()).filter((s) => s.settings.allowGlobalRankings)
    pool = (await Promise.all(schools.map((s) => data.students.bySchool(s.id)))).flat()
    if (!pool.some((s) => s.id === viewer.id)) pool.push(viewer)
  }
  const attempts = await data.attempts.forStudents(pool.map((s) => s.id))
  const xp = weekXp(attempts, subject, now())
  return buildLeaderboard(
    pool.map((s) => ({ studentId: s.id, nickname: s.nickname, schoolId: s.schoolId, optedIn: s.rankingOptIn, value: xp.get(s.id) ?? 0 })),
    viewer.id,
    subject,
  )
}

/** Personal progress: XP per week for the last 8 weeks. */
export async function personalWeeks(studentId: string, subject: Subject): Promise<{ label: string; xp: number }[]> {
  const attempts = (await data.attempts.forStudent(studentId)).filter((a) => a.subject === subject)
  const t = now()
  return Array.from({ length: 8 }, (_, i) => {
    const end = t - (7 - i) * 7 * DAY_MS
    const start = end - 7 * DAY_MS
    const xp = attempts.filter((a) => a.at > start && a.at <= end).reduce((s, a) => s + a.xp, 0)
    return { label: i === 7 ? 'This week' : `${7 - i}w ago`, xp }
  })
}

// ---------------------------------------------------------------- friend challenges

/** Only opted-in students in the same school (never across schools). */
export async function challengeOpponents(viewer: Student): Promise<Student[]> {
  if (!viewer.schoolId || !viewer.challengeOptIn) return []
  return (await data.students.bySchool(viewer.schoolId)).filter((s) => s.id !== viewer.id && s.challengeOptIn)
}

export async function createChallenge(c: Omit<Challenge, 'id' | 'createdAt' | 'status' | 'opponentScore'> & { opponentScore?: number | null; status?: Challenge['status'] }): Promise<Challenge> {
  const [a, b] = await Promise.all([data.students.get(c.challengerId), data.students.get(c.opponentId)])
  if (!a || !b || !a.schoolId || a.schoolId !== b.schoolId || !a.challengeOptIn || !b.challengeOptIn) throw new Error('Challenges are only between opted-in students at the same school.')
  const ch: Challenge = { opponentScore: null, status: 'pending', ...c, id: uid('chl'), createdAt: now() }
  await data.challenges.put(ch)
  return ch
}

export async function completeChallenge(id: string, opponentScore: number) {
  const c = await data.challenges.get(id)
  if (c) await data.challenges.put({ ...c, opponentScore, status: 'complete' })
}

export async function declineChallenge(id: string) {
  const c = await data.challenges.get(id)
  if (c) await data.challenges.put({ ...c, status: 'declined' })
}

/** Accuracy used to simulate a live opponent. */
export async function opponentAccuracy(studentId: string, skillId: string): Promise<number> {
  const atts = (await data.attempts.forSkill(studentId, skillId)).slice(-20)
  if (!atts.length) return 0.6
  return Math.min(0.92, Math.max(0.3, atts.filter((a) => a.outcome === 'correct' || a.outcome === 'almost_retry_correct').length / atts.length))
}

export async function updateStudentPrefs(id: string, patch: Partial<Pick<Student, 'rankingOptIn' | 'challengeOptIn' | 'nickname' | 'pendingNickname' | 'nicknameStatus'>>) {
  const s = await data.students.get(id)
  if (s) await data.students.put({ ...s, ...patch })
}
