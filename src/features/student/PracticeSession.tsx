import { useCallback, useState } from 'react'
import { Celebration, type CelebrationEvent } from '../../components/Celebration'
import { Button, Card, ProgressBar } from '../../components/ui'
import { skillById } from '../../content/curriculum'
import type { AttemptContext, Question } from '../../domain/types'
import { isCorrectOutcome } from '../../engine/mastery'
import { recordAnswer } from '../../services/learning'
import { useSession } from '../../state/session'
import { QuestionCard, type Graded } from './QuestionCard'

export interface SessionSummary {
  correct: number
  total: number
  xp: number
  results: { question: Question; graded: Graded }[]
}

/**
 * Runs a list of questions. Records each answer (XP, mastery) unless
 * `record` is false, and celebrates level-ups and new stages.
 */
export function PracticeSession({
  studentId,
  questions,
  context,
  onDone,
  record = true,
  showSolution = true,
  title,
}: {
  studentId: string
  questions: Question[]
  context: AttemptContext
  onDone(summary: SessionSummary): void
  record?: boolean
  showSolution?: boolean
  title?: string
}) {
  const bump = useSession((s) => s.bump)
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<SessionSummary['results']>([])
  const [xp, setXp] = useState(0)
  const [celebration, setCelebration] = useState<CelebrationEvent | null>(null)
  const closeCelebration = useCallback(() => setCelebration(null), [])
  const q = questions[index]

  async function onGraded(g: Graded) {
    setResults((r) => [...r, { question: q, graded: g }])
    if (!record) return
    const res = await recordAnswer({ studentId, question: q, outcome: g.outcome, almostReason: g.almostReason, context })
    setXp((x) => x + res.attempt.xp)
    if (res.levelAfter > res.levelBefore) setCelebration({ kind: 'level', level: res.levelAfter })
    else if (res.stageUp && res.progress.stage !== 'attempted')
      setCelebration({ kind: 'stage', stage: res.progress.stage, skillName: skillById(q.skillId)?.name ?? '' })
    bump()
  }

  function next() {
    if (index + 1 >= questions.length) {
      const all = results
      onDone({ correct: all.filter((r) => isCorrectOutcome(r.graded.outcome)).length, total: questions.length, xp, results: all })
      return
    }
    setIndex(index + 1)
  }

  if (!q) return null
  return (
    <Card>
      <Celebration event={celebration} onClose={closeCelebration} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{title}</h2>
        <span className="text-sm text-slate-700">
          Question {index + 1} of {questions.length}
          {record && context !== 'diagnostic' && ` · +${xp} XP this session`}
        </span>
      </div>
      <ProgressBar value={index / questions.length} label="Session progress" className="mb-5" />
      <QuestionCard
        key={q.id}
        question={q}
        onGraded={onGraded}
        onNext={next}
        showSolution={showSolution}
        nextLabel={index + 1 >= questions.length ? 'Finish' : 'Next question'}
      />
    </Card>
  )
}

export function SessionResult({ summary, onAgain, onHome, againLabel = 'Practice again' }: { summary: SessionSummary; onAgain?(): void; onHome(): void; againLabel?: string }) {
  return (
    <Card>
      <div role="status" className="space-y-3">
        <h2 className="text-2xl font-bold">Session complete</h2>
        <p className="text-lg">
          You got <strong>{summary.correct}</strong> of {summary.total} correct
          {summary.xp > 0 && (
            <>
              {' '}
              and earned <strong>{summary.xp} XP</strong>
            </>
          )}
          .
        </p>
        <p className="text-slate-700">Every question you try builds the skill. XP is never taken away.</p>
        <div className="flex flex-wrap gap-3">
          {onAgain && <Button onClick={onAgain}>{againLabel}</Button>}
          <Button variant="secondary" onClick={onHome}>
            Back to dashboard
          </Button>
        </div>
      </div>
    </Card>
  )
}
