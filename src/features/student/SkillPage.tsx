import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { MathText } from '../../components/MathText'
import { Button, Card, Loading, StageBadge } from '../../components/ui'
import { SESSION_OPTIONS, type SessionOptionId } from '../../config/learning'
import { cardForSkill, skillById, topicById } from '../../content/curriculum'
import type { Question, ReferenceCard } from '../../domain/types'
import { getStudentOverview, markCardSeen, stageOf } from '../../services/learning'
import { buildSession } from '../../services/practice'
import { useSession } from '../../state/session'
import { useLive } from '../../state/useLive'
import { PracticeSession, SessionResult, type SessionSummary } from './PracticeSession'

/** The "15-second concept cut": why it matters, one rule, one watch-out, correct vs. common mistake. */
export function ConceptCut({ card }: { card: ReferenceCard }) {
  return (
    <div className="space-y-3 text-lg">
      <p className="rounded-xl bg-sky-50 px-3 py-2 text-sky-950">
        <span aria-hidden="true">💡 </span>
        <strong>Why it matters: </strong>
        {card.whyItMatters}
      </p>
      <div className="rounded-xl border-l-4 border-blue-700 bg-blue-50 p-3">
        <h3 className="font-bold">The rule</h3>
        <p>
          <MathText text={card.coreRule} />
        </p>
      </div>
      <p className="rounded-xl border-l-4 border-amber-500 bg-amber-50 p-3 text-amber-950">
        <span aria-hidden="true">⚠ </span>
        <strong>Watch out: </strong>
        <MathText text={card.watchOut} />
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border-2 border-emerald-600 bg-white p-3">
          <h3 className="font-bold text-emerald-900">
            <span aria-hidden="true">✓ </span>Correct
          </h3>
          <p>
            <MathText text={card.compare.correct} />
          </p>
        </div>
        <div className="rounded-xl border-2 border-dashed border-amber-500 bg-white p-3">
          <h3 className="font-bold text-amber-900">
            <span aria-hidden="true">✗ </span>Common mistake
          </h3>
          <p>
            <MathText text={card.compare.mistake} />
          </p>
          <p className="mt-1 text-base text-slate-700">
            <MathText text={card.compare.note} />
          </p>
        </div>
      </div>
    </div>
  )
}

export function ReferenceCardView({ card }: { card: ReferenceCard }) {
  return (
    <div className="space-y-4 text-lg">
      <ConceptCut card={card} />
      <details className="rounded-xl border border-slate-200 p-3">
        <summary className="tap cursor-pointer font-semibold">Key words and worked examples</summary>
        <div className="mt-3 space-y-4">
          <div>
            <h3 className="mb-1 font-bold">Key words & symbols</h3>
            <dl className="grid gap-1 sm:grid-cols-[auto_1fr] sm:gap-x-4">
              {card.vocabulary.map((v) => (
                <div key={v.term} className="contents">
                  <dt className="font-semibold">
                    <MathText text={v.term} />
                  </dt>
                  <dd className="mb-1 text-slate-800">
                    <MathText text={v.meaning} />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {card.examples.map((ex, i) => (
              <div key={i} className="rounded-xl border border-slate-200 p-3">
                <h3 className="font-bold">Example {i + 1}</h3>
                <p>
                  <MathText text={ex.problem} />
                </p>
                <ol className="list-decimal pl-6 text-slate-800">
                  {ex.steps.map((s, j) => (
                    <li key={j}>
                      <MathText text={s} />
                    </li>
                  ))}
                </ol>
                <p className="font-semibold">
                  Answer: <MathText text={ex.answer} />
                </p>
              </div>
            ))}
          </div>
          <p className="text-slate-800">
            <strong>More on this: </strong>
            <MathText text={card.pitfall} />
          </p>
        </div>
      </details>
    </div>
  )
}

export function SkillPage({ context = 'practice' }: { context?: 'practice' | 'assignment' }) {
  const { skillId = '' } = useParams()
  const studentId = useSession((s) => s.userIds.student) ?? ''
  const navigate = useNavigate()
  const overview = useLive(() => getStudentOverview(studentId), [studentId])
  const [mode, setMode] = useState<'card' | 'practice' | 'result'>('card')
  const [questions, setQuestions] = useState<Question[]>([])
  const [summary, setSummary] = useState<SessionSummary | null>(null)
  const [cardOpen, setCardOpen] = useState(false)
  const [option, setOption] = useState<SessionOptionId>('focus')
  const [runKey, setRunKey] = useState(0)

  const skill = skillById(skillId)
  const card = cardForSkill(skillId)
  if (!skill || !card) return <p>Skill not found.</p>
  if (!overview) return <Loading />

  const stage = stageOf(overview.progress, skillId)
  const seen = overview.student.cardsSeen.includes(skillId)
  const chosen = SESSION_OPTIONS.find((o) => o.id === option) ?? SESSION_OPTIONS[1]

  function start() {
    setQuestions(buildSession(skillId, stage, option))
    setRunKey((k) => k + 1)
    setMode('practice')
  }

  async function acknowledge() {
    await markCardSeen(studentId, skillId)
    useSession.getState().bump()
    start()
  }

  const lengthPicker = (
    <fieldset className="space-y-2">
      <legend className="mb-1 font-semibold">How much time do you have?</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {SESSION_OPTIONS.map((o) => (
          <label
            key={o.id}
            className={`tap flex cursor-pointer flex-col rounded-xl border-2 px-3 py-2 ${option === o.id ? 'border-blue-700 bg-blue-50' : 'border-slate-300 bg-white'}`}
          >
            <span className="flex items-center gap-2 font-semibold">
              <input type="radio" name="session-length" value={o.id} checked={option === o.id} onChange={() => setOption(o.id)} />
              {o.label}
            </span>
            <span className="text-sm text-slate-700">
              About {o.minutes} min · {o.count} questions
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )

  return (
    <div className="space-y-4">
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link to="/student" className="text-blue-800 underline">
          Dashboard
        </Link>{' '}
        / {topicById(skill.topicId)?.name}
      </nav>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold">{skill.name}</h1>
        <StageBadge stage={stage} />
      </div>

      {mode === 'card' &&
        (!seen ? (
          <Card title="15-second concept cut">
            <ReferenceCardView card={card} />
            <div className="mt-5 space-y-4">
              {lengthPicker}
              <Button onClick={acknowledge}>Got it. Start {chosen.label}</Button>
            </div>
          </Card>
        ) : (
          <Card>
            <p className="mb-2 text-lg">{skill.description}</p>
            <p className="mb-4 text-slate-800">
              <span aria-hidden="true">💡 </span>
              {card.whyItMatters}
            </p>
            <div className="space-y-4">
              {lengthPicker}
              <div className="flex flex-wrap gap-3">
                <Button onClick={start}>Start {chosen.label}</Button>
                <Button variant="secondary" onClick={() => setCardOpen((o) => !o)} aria-expanded={cardOpen}>
                  {cardOpen ? 'Hide' : 'Show'} concept cut
                </Button>
              </div>
            </div>
            {cardOpen && (
              <div className="mt-4">
                <ReferenceCardView card={card} />
              </div>
            )}
          </Card>
        ))}

      {mode === 'practice' && (
        <>
          <p className="text-slate-800">
            <span aria-hidden="true">💡 </span>
            <strong>Why it matters: </strong>
            {card.whyItMatters}
          </p>
          <PracticeSession
            key={runKey}
            studentId={studentId}
            questions={questions}
            context={context}
            title={`${chosen.label}: ${skill.name}`}
            onDone={(s) => {
              setSummary(s)
              setMode('result')
            }}
          />
        </>
      )}

      {mode === 'result' && summary && <SessionResult summary={summary} studentId={studentId} onAgain={start} againLabel={`Another ${chosen.label}`} onHome={() => navigate('/student')} />}
    </div>
  )
}
