import { data } from '../data'
import type { Explanation } from '../domain/types'
import { now } from '../lib/clock'
import { uid } from '../lib/id'
import { teacherStudents } from './school'

/**
 * Hook for automatic grading later (e.g. an LLM rubric: correct? simple? uses an everyday example?).
 * Nothing is registered in the prototype, so explanations wait for a teacher.
 */
export interface ExplanationGrader {
  grade(e: Explanation): Promise<{ score: number; feedback: string }>
}

let grader: ExplanationGrader | null = null
export function registerExplanationGrader(g: ExplanationGrader | null) {
  grader = g
}

export async function saveExplanation(studentId: string, skillId: string, prompt: string, text: string): Promise<Explanation> {
  const e: Explanation = {
    id: uid('exp'),
    studentId,
    skillId,
    subject: 'math',
    prompt,
    text: text.trim(),
    at: now(),
    status: 'new',
    teacherRating: null,
    teacherNote: null,
    autoScore: null,
    autoFeedback: null,
  }
  if (grader) {
    const r = await grader.grade(e)
    e.autoScore = r.score
    e.autoFeedback = r.feedback
  }
  await data.explanations.put(e)
  return e
}

export async function explanationsForTeacher(teacherId: string): Promise<Explanation[]> {
  const ids = (await teacherStudents(teacherId)).map((s) => s.id)
  return (await data.explanations.forStudents(ids)).sort((a, b) => b.at - a.at)
}

export async function reviewExplanation(id: string, rating: 'clear' | 'needs_work', note: string) {
  const e = await data.explanations.get(id)
  if (e) await data.explanations.put({ ...e, status: 'reviewed', teacherRating: rating, teacherNote: note.trim() || null })
}
