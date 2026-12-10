import { useCallback, useState } from 'react'
import { Celebration, type CelebrationEvent } from '../../components/Celebration'
import { Button, Card, ProgressBar } from '../../components/ui'
import { RECOVERY_AFTER_MISSES, RECOVERY_BONUS_XP, SOLO_BONUS_XP } from '../../config/learning'
import { skillById } from '../../content/curriculum'
import { data } from '../../data'
import type { AttemptContext, Question } from '../../domain/types'
import { isCorrectOutcome } from '../../engine/mastery'
import { now } from '../../lib/clock'
import { weeklyGoal } from '../../services/engagement'
import { saveExplanation } from '../../services/explanations'
import { recordAnswer } from '../../services/learning'
import { useSession } from '../../state/session'
import { useLive } from '../../state/useLive'
import { recoveryItems } from '../../services/practice'
import { QuestionCard, type Graded } from './QuestionCard'
import { Whale } from '../../components/Whale'

export interface SessionSummary {
  correct: number
  total: number
  xp: number
  bonusXp: number
  warmups: number
  results: { question: Question; graded: Graded }[]
}

const RECOVERY_CONTEXTS: AttemptContext[] = ['practice', 'assignment']

/**
 * Runs a list of questions. Records each answer (XP, mastery) unless
 * `record` is false, and celebrates level-ups and new stages.
 * After repeated misses it offers a short warm-up (recovery loop) once per session.
 */
export function PracticeSession({
  studentId,
  questions: initial,
  context,
  onDone,
  record = true,
  showSolution = true,
  showHints,
  title,
  bugEntryIds,
}: {
  studentId: string
  questions: Question[]
  context: AttemptContext
  onDone(summary: SessionSummary): void
  record?: boolean
  showSolution?: boolean
  /** Defaults to on for practice and assignments, off for diagnostic and retention checks. */
  showHints?: boolean
  title?: string
  /** Maps question id → Bug Bank entry when replaying missed items. */
  bugEntryIds?: Record<string, string>
}) {
  const bump = useSession((s) => s.bump)
  const [questions, setQuestions] = useState<Question[]>(initial)
  const [recoveryIds, setRecoveryIds] = useState<Set<string>>(new Set())
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<SessionSummary['results']>([])
  const [xp, setXp] = useState(0)
  const [bonusXp, setBonusXp] = useState(0)
  const [missStreak, setMissStreak] = useState(0)
  const [recoveryOffered, setRecoveryOffered] = useState(false)
  const [offer, setOffer] = useState(false)
  const [lastBonus, setLastBonus] = useState<string | null>(null)
  const [celebration, setCelebration] = useState<CelebrationEvent | null>(null)
  const closeCelebration = useCallback(() => setCelebration(null), [])
  const q = questions[index]
  const hintsOn = showHints ?? (context === 'practice' || context === 'assignment')
  const isRecovery = q ? recoveryIds.has(q.id) : false

  async function onGraded(g: Graded) {
    setResults((r) => [...r, { question: q, graded: g }])
    if (!isRecovery) setMissStreak((m) => (isCorrectOutcome(g.outcome) ? 0 : m + 1))
    if (!record) return
    const res = await recordAnswer({
      studentId,
      question: q,
      outcome: g.outcome,
      almostReason: g.almostReason,
      context,
      hintsUsed: g.hintsUsed,
      misconception: g.misconception,
      studentAnswer: g.studentAnswer,
      recovery: isRecovery,
      bugEntryId: bugEntryIds?.[q.id],
    })
    setXp((x) => x + res.attempt.xp)
    const b = res.attempt.bonusXp ?? 0
    setBonusXp((x) => x + b)
    setLastBonus(b > 0 ? (isRecovery ? `+${RECOVERY_BONUS_XP} warm-up bonus` : `+${SOLO_BONUS_XP} solo bonus`) : null)
    if (res.levelAfter > res.levelBefore) setCelebration({ kind: 'level', level: res.levelAfter })
    else if (res.stageUp && res.progress.stage !== 'attempted')
      setCelebration({ kind: 'stage', stage: res.progress.stage, skillName: skillById(q.skillId)?.name ?? '' })
    bump()
  }

  function finish() {
    const all = results
    onDone({
      correct: all.filter((r) => !recoveryIds.has(r.question.id) && isCorrectOutcome(r.graded.outcome)).length,
      total: questions.length - recoveryIds.size,
      xp,
      bonusXp,
      warmups: recoveryIds.size,
      results: all,
    })
  }

  function advance() {
    setLastBonus(null)
    if (index + 1 >= questions.length) finish()
    else setIndex(index + 1)
  }

  function next() {
    const shouldOffer = record && !recoveryOffered && RECOVERY_CONTEXTS.includes(context) && missStreak >= RECOVERY_AFTER_MISSES && index + 1 < questions.length
    if (shouldOffer) {
      setRecoveryOffered(true)
      setOffer(true)
      return
    }
    advance()
  }

  function acceptWarmup() {
    const items = recoveryItems(q.skillId)
    setQuestions((qs) => [...qs.slice(0, index + 1), ...items, ...qs.slice(index + 1)])
    setRecoveryIds((s) => new Set([...s, ...items.map((i) => i.id)]))
    setMissStreak(0)
    setOffer(false)
    setLastBonus(null)
    setIndex(index + 1)
  }

  function skipWarmup() {
    setOffer(false)
    setMissStreak(0)
    advance()
  }

  async function onExplain(text: string) {
    await saveExplanation(studentId, q.skillId, q.prompt, text)
    bump()
  }

  if (!q) return null
  const mainTotal = questions.length - recoveryIds.size
  const mainDone = questions.slice(0, index).filter((x) => !recoveryIds.has(x.id)).length
  const prereq = skillById(skillById(q.skillId)?.prerequisites[0] ?? '')

  return (
    <Card>
      <Celebration event={celebration} onClose={closeCelebration} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{title}</h2>
        <span className="text-sm text-slate-700">
          {isRecovery ? 'Warm-up' : `Question ${Math.min(mainDone + 1, mainTotal)} of ${mainTotal}`}
          {record && context !== 'diagnostic' && ` · +${xp} XP this session`}
        </span>
      </div>
      <ProgressBar value={mainDone / mainTotal} label="Session progress" className="mb-5" />
      {offer ? (
        <div role="status" className="space-y-3 rounded-xl border border-sky-200 bg-sky-50 p-4 text-lg text-sky-950">
          <h3 className="font-bold">Quick warm-up?</h3>
          <p>
            Two short problems{prereq ? ` on ${prereq.name}` : ''} to get back in rhythm. Each one you get right earns +{RECOVERY_BONUS_XP} XP. Then you’ll pick up right where you left off.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button onClick={acceptWarmup}>Start warm-up</Button>
            <Button variant="secondary" onClick={skipWarmup}>
              Keep going
            </Button>
          </div>
        </div>
      ) : (
        <>
          <QuestionCard
            key={q.id}
            question={q}
            onGraded={onGraded}
            onNext={next}
            showSolution={showSolution}
            showHints={hintsOn}
            label={isRecovery ? 'Warm-up' : undefined}
            onExplain={record && context !== 'diagnostic' ? onExplain : undefined}
            nextLabel={index + 1 >= questions.length ? 'Finish' : 'Next question'}
          />
          {lastBonus && (
            <p className="mt-3 text-base font-semibold text-emerald-800" role="status">
              ★ {lastBonus}
            </p>
          )}
        </>
      )}
    </Card>
  )
}

function WeeklyGoalLine({ studentId }: { studentId: string }) {
  const goal = useLive(async () => weeklyGoal(await data.attempts.forStudent(studentId), now()), [studentId])
  if (!goal) return null
  return (
    <p className="text-slate-800">
      This week: <strong>{goal.count}</strong> of {goal.goal} practice days
      {goal.met ? ' — weekly goal reached ✓' : '.'}
    </p>
  )
}

export function SessionResult({
  summary,
  onAgain,
  onHome,
  againLabel = 'Practice again',
  studentId,
}: {
  summary: SessionSummary
  onAgain?(): void
  onHome(): void
  againLabel?: string
  studentId?: string
}) {
  return (
    <Card>
      <div role="status" className="space-y-3">
        <div className="flex items-center gap-3">
          <Whale size={84} mood="cheer" className="animate-pop" />
          <h2 className="text-2xl font-bold">
            <span aria-hidden="true">✓ </span>Set complete
          </h2>
        </div>
        <p className="text-lg">
          You got <strong>{summary.correct}</strong> of {summary.total} correct
          {summary.xp > 0 && (
            <>
              {' '}
              and earned <strong>{summary.xp} XP</strong>
              {summary.bonusXp > 0 && <> (including {summary.bonusXp} bonus)</>}
            </>
          )}
          .
        </p>
        {summary.warmups > 0 && <p className="text-slate-800">You also finished {summary.warmups} warm-up problems. Nice recovery.</p>}
        {studentId && <WeeklyGoalLine studentId={studentId} />}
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
