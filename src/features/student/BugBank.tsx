import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MathText } from '../../components/MathText'
import { Button, Card, Loading } from '../../components/ui'
import { WhaleSays } from '../../components/Whale'
import { BUG_REVIEW_COUNT } from '../../config/learning'
import { skillById } from '../../content/curriculum'
import { data } from '../../data'
import type { BugBankEntry, Question } from '../../domain/types'
import { MISCONCEPTIONS } from '../../engine/misconceptions'
import { weeklyGoal } from '../../services/engagement'
import { pickWeakSet, summarise } from '../../services/bugBank'
import { now } from '../../lib/clock'
import { useSession } from '../../state/session'
import { useLive } from '../../state/useLive'
import { PracticeSession, SessionResult, type SessionSummary } from './PracticeSession'

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Weekly participation goal (days, not a streak): missing a day never resets anything. */
export function WeeklyGoalCard({ studentId }: { studentId: string }) {
  const goal = useLive(async () => weeklyGoal(await data.attempts.forStudent(studentId), now()), [studentId])
  if (!goal) return <Card title="This week">…</Card>
  return (
    <Card title="This week">
      <p className="mb-3 text-lg">
        {goal.met ? (
          <>Weekly goal reached ✓ ({goal.count} days)</>
        ) : (
          <>
            <strong>{goal.count}</strong> of {goal.goal} practice days
          </>
        )}
      </p>
      <ol className="flex gap-1" aria-label="Practice days this week">
        {goal.days.map((d, i) => (
          <li key={i} className="flex flex-col items-center gap-1 text-xs text-slate-700">
            <span
              aria-hidden="true"
              className={`h-6 w-6 rounded-full border-2 ${d ? 'border-emerald-600 bg-emerald-500' : i === goal.todayIndex ? 'border-blue-600 bg-white' : 'border-slate-300 bg-white'}`}
            />
            <span>
              {DAY_NAMES[i]}
              <span className="sr-only">{d ? ': practiced' : ': no practice'}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-sm text-slate-700">Any day works. A missed day doesn’t reset anything.</p>
    </Card>
  )
}

export function BugBankCard({ studentId }: { studentId: string }) {
  const s = useLive(async () => summarise(await data.bugBank.forStudent(studentId)), [studentId])
  return (
    <Card title="My Bug Bank">
      {!s ? (
        <p>…</p>
      ) : s.open.length === 0 ? (
        <p className="text-lg">No open bugs. Misses and “almost” answers will collect here so you can fix them later.</p>
      ) : (
        <>
          <p className="text-lg">
            <strong>{s.open.length}</strong> to fix{s.fixed > 0 && <>, {s.fixed} already fixed</>}.
          </p>
          {s.byTag[0] && <p className="text-slate-700">Most common: {MISCONCEPTIONS[s.byTag[0].tag].label}</p>}
        </>
      )}
      <Link to="/student/bugs" className="mt-2 inline-block font-semibold text-blue-800 underline">
        Open my Bug Bank
      </Link>
    </Card>
  )
}

export function BugBankPage() {
  const studentId = useSession((s) => s.userIds.student) ?? ''
  const navigate = useNavigate()
  const entries = useLive(() => data.bugBank.forStudent(studentId), [studentId])
  const [review, setReview] = useState<{ questions: Question[]; map: Record<string, string> } | null>(null)
  const [summary, setSummary] = useState<SessionSummary | null>(null)
  const [runKey, setRunKey] = useState(0)

  if (!entries) return <Loading />
  const s = summarise(entries)

  function startReview(list: BugBankEntry[]) {
    const questions = list.map((e, i) => ({ ...e.question, id: `${e.question.id}-r${e.reviewCount}-${i}` }))
    const map = Object.fromEntries(questions.map((q, i) => [q.id, list[i].id]))
    setSummary(null)
    setReview({ questions, map })
    setRunKey((k) => k + 1)
  }

  if (summary)
    return (
      <SessionResult
        summary={summary}
        studentId={studentId}
        onAgain={s.open.length ? () => startReview(pickWeakSet(entries)) : undefined}
        againLabel="Review 5 more"
        onHome={() => {
          setSummary(null)
          setReview(null)
          navigate('/student/bugs')
        }}
      />
    )

  if (review)
    return (
      <PracticeSession
        key={runKey}
        studentId={studentId}
        questions={review.questions}
        context="practice"
        bugEntryIds={review.map}
        title="Bug Bank review"
        onDone={(sum) => {
          setSummary(sum)
        }}
      />
    )

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">My Bug Bank</h1>
      <p className="text-lg text-slate-800">
        Every miss and “almost” answer lands here, sorted by the kind of slip. Fix one correctly and it moves to “fixed”. Bugs are how everyone learns, so there is no penalty for having them.
      </p>
      {s.open.length === 0 ? (
        <WhaleSays mood="cheer">No open bugs right now. {s.fixed > 0 && `You’ve fixed ${s.fixed}.`}</WhaleSays>
      ) : (
        <>
          <Button onClick={() => startReview(pickWeakSet(entries))}>Review my {Math.min(BUG_REVIEW_COUNT, s.open.length)} weak problems</Button>
          {s.byTag.map(({ tag, count }) => {
            const info = MISCONCEPTIONS[tag]
            const list = s.open.filter((e) => e.tag === tag)
            return (
              <Card key={tag} title={`${info.label} (${count})`}>
                <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-amber-950">
                  <span aria-hidden="true">→ </span>
                  {info.tip}
                </p>
                <ul className="space-y-2">
                  {list.slice(0, 5).map((e) => (
                    <li key={e.id} className="rounded-lg border border-slate-200 p-2">
                      <p className="text-sm text-slate-600">{skillById(e.skillId)?.name}</p>
                      <p className="text-lg">
                        <MathText text={e.question.prompt} />
                      </p>
                      {e.studentAnswer && (
                        <p className="text-slate-700">
                          Your answer: <MathText text={e.question.answer.kind === 'math' ? `$${e.studentAnswer}$` : e.studentAnswer} />
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
                {list.length > 5 && <p className="mt-2 text-sm text-slate-700">+{list.length - 5} more</p>}
                <Button variant="secondary" className="mt-3" onClick={() => startReview(list.slice(0, BUG_REVIEW_COUNT))}>
                  Fix these
                </Button>
              </Card>
            )
          })}
        </>
      )}
    </div>
  )
}
