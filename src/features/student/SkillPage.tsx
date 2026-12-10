import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { MathText } from '../../components/MathText'
import { Button, Card, Loading, StageBadge } from '../../components/ui'
import { PRACTICE_SESSION_LENGTH } from '../../config/learning'
import { cardForSkill, skillById, topicById } from '../../content/curriculum'
import type { Question, ReferenceCard } from '../../domain/types'
import { generateSet } from '../../engine/generators/registry'
import { tiersForStage } from '../../engine/mastery'
import { getStudentOverview, markCardSeen, stageOf } from '../../services/learning'
import { useSession } from '../../state/session'
import { useLive } from '../../state/useLive'
import { PracticeSession, SessionResult, type SessionSummary } from './PracticeSession'

export function ReferenceCardView({ card }: { card: ReferenceCard }) {
  return (
    <div className="space-y-4 text-lg">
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
      <div className="rounded-xl border-l-4 border-blue-700 bg-blue-50 p-3">
        <h3 className="font-bold">Core rule</h3>
        <p>
          <MathText text={card.coreRule} />
        </p>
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
      <div className="rounded-xl border-l-4 border-amber-500 bg-amber-50 p-3">
        <h3 className="font-bold">
          <span aria-hidden="true">⚠ </span>Common pitfall
        </h3>
        <p>
          <MathText text={card.pitfall} />
        </p>
      </div>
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

  const skill = skillById(skillId)
  const card = cardForSkill(skillId)
  if (!skill || !card) return <p>Skill not found.</p>
  if (!overview) return <Loading />

  const stage = stageOf(overview.progress, skillId)
  const seen = overview.student.cardsSeen.includes(skillId)

  function start() {
    setQuestions(generateSet(skillId, tiersForStage(stage).slice(0, PRACTICE_SESSION_LENGTH)))
    setMode('practice')
  }

  async function acknowledge() {
    await markCardSeen(studentId, skillId)
    useSession.getState().bump()
    start()
  }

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
          <Card title="Reference Card">
            <p className="mb-4 text-slate-700">Read this quick card before you start. You’ll only need to do this once for each skill.</p>
            <ReferenceCardView card={card} />
            <div className="mt-5">
              <Button onClick={acknowledge}>I’ve read it. Start practice</Button>
            </div>
          </Card>
        ) : (
          <Card>
            <p className="mb-4 text-lg">{skill.description}</p>
            <div className="flex flex-wrap gap-3">
              <Button onClick={start}>Start practice ({PRACTICE_SESSION_LENGTH} questions)</Button>
              <Button variant="secondary" onClick={() => setCardOpen((o) => !o)} aria-expanded={cardOpen}>
                {cardOpen ? 'Hide' : 'Show'} reference card
              </Button>
            </div>
            {cardOpen && (
              <div className="mt-4">
                <ReferenceCardView card={card} />
              </div>
            )}
          </Card>
        ))}

      {mode === 'practice' && (
        <PracticeSession
          studentId={studentId}
          questions={questions}
          context={context}
          title={`Practice: ${skill.name}`}
          onDone={(s) => {
            setSummary(s)
            setMode('result')
          }}
        />
      )}

      {mode === 'result' && summary && <SessionResult summary={summary} onAgain={start} onHome={() => navigate('/student')} />}
    </div>
  )
}
