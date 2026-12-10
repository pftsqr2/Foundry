import { BUG_REVIEW_COUNT } from '../config/learning'
import { data } from '../data'
import type { BugBankEntry, MisconceptionTag, Question } from '../domain/types'
import { uid } from '../lib/id'

/** Misses and "almost" answers are collected automatically, tagged by misconception. */
export async function addToBugBank(studentId: string, question: Question, tag: MisconceptionTag, studentAnswer: string, at: number) {
  await data.bugBank.put({
    id: uid('bug'),
    studentId,
    skillId: question.skillId,
    subject: question.subject,
    tag,
    question: { ...question, id: `review-${question.id}` },
    studentAnswer,
    at,
    resolved: false,
    reviewCount: 0,
  })
}

/** A correct review clears the entry; a miss keeps it for next time. */
export async function reviewBugEntry(id: string, correct: boolean) {
  const e = await data.bugBank.get(id)
  if (e) await data.bugBank.put({ ...e, reviewCount: e.reviewCount + 1, resolved: e.resolved || correct })
}

export interface BugSummary {
  open: BugBankEntry[]
  fixed: number
  byTag: { tag: MisconceptionTag; count: number }[]
}

export function summarise(entries: BugBankEntry[]): BugSummary {
  const open = entries.filter((e) => !e.resolved).sort((a, b) => b.at - a.at)
  const counts = new Map<MisconceptionTag, number>()
  for (const e of open) counts.set(e.tag, (counts.get(e.tag) ?? 0) + 1)
  return {
    open,
    fixed: entries.length - open.length,
    byTag: [...counts.entries()].map(([tag, count]) => ({ tag, count })).sort((a, b) => Number(a.tag === 'other') - Number(b.tag === 'other') || b.count - a.count),
  }
}

/** "Review my 5 weak problems": most frequent misconceptions first, then most recent; one per tag before repeating. */
export function pickWeakSet(entries: BugBankEntry[], n = BUG_REVIEW_COUNT): BugBankEntry[] {
  const { open, byTag } = summarise(entries)
  const queues = byTag.map(({ tag }) => open.filter((e) => e.tag === tag))
  const out: BugBankEntry[] = []
  while (out.length < n && queues.some((q) => q.length)) {
    for (const q of queues) {
      const e = q.shift()
      if (e && out.length < n) out.push(e)
    }
  }
  return out
}
