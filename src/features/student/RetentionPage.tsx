import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button, Card, Loading, StageBadge } from '../../components/ui'
import { RETENTION } from '../../config/learning'
import { skillById } from '../../content/curriculum'
import type { Question, SkillProgress } from '../../domain/types'
import { generateSet } from '../../engine/generators/registry'
import { isRetentionDue } from '../../engine/mastery'
import { now } from '../../lib/clock'
import { completeRetention, getStudentOverview } from '../../services/learning'
import { useSession } from '../../state/session'
import { useLive } from '../../state/useLive'
import { PracticeSession } from './PracticeSession'

/** 30-day retention check: pass every question to lock mastery permanently. No reference card. */
export function RetentionPage() {
  const { skillId = '' } = useParams()
  const studentId = useSession((s) => s.userIds.student) ?? ''
  const navigate = useNavigate()
  const overview = useLive(() => getStudentOverview(studentId), [studentId])
  const [questions, setQuestions] = useState<Question[] | null>(null)
  const [result, setResult] = useState<SkillProgress | null>(null)
  const skill = skillById(skillId)
  if (!skill) return <p>Skill not found.</p>
  if (!overview) return <Loading />
  const p = overview.progress.get(skillId)

  if (result) {
    const locked = result.stage === 'locked'
    return (
      <Card>
        <div role="status" className="space-y-3">
          <h1 className="text-2xl font-extrabold">{locked ? 'Mastery locked in!' : 'Still Mastered: review recommended'}</h1>
          <StageBadge stage={result.stage} />
          <p className="text-lg">
            {locked
              ? `You remembered ${skill.name} after 30 days. This skill is now permanently locked as mastered.`
              : `You kept your Mastered stage. A short review will help, and you can try the check again in ${RETENTION.retryAfterDays} days.`}
          </p>
          <div className="flex gap-3">
            {!locked && <Button onClick={() => navigate(`/student/skill/${skillId}`)}>Review now</Button>}
            <Button variant="secondary" onClick={() => navigate('/student')}>
              Back to dashboard
            </Button>
          </div>
        </div>
      </Card>
    )
  }

  if (!p || !isRetentionDue(p, now())) {
    return (
      <Card title="Mastery check">
        <p className="text-lg">This check isn’t ready yet. It unlocks 30 days after you reach Mastered.</p>
        <Link to="/student" className="mt-3 inline-block text-blue-800 underline">
          Back to dashboard
        </Link>
      </Card>
    )
  }

  if (!questions) {
    return (
      <Card title={`30-day mastery check: ${skill.name}`}>
        <p className="mb-4 text-lg">
          {RETENTION.questionCount} questions like the ones you mastered. Get all {RETENTION.requiredCorrect} right to earn{' '}
          <strong>Locked Mastery</strong>. If you miss one, you keep Mastered and can try again later.
        </p>
        <Button onClick={() => setQuestions(generateSet(skillId, ['standard', 'advanced', 'advanced']))}>Start the check</Button>
      </Card>
    )
  }

  return (
    <PracticeSession
      studentId={studentId}
      questions={questions}
      context="retention"
      title={`Mastery check: ${skill.name}`}
      onDone={async (s) => {
        const next = await completeRetention(studentId, skillId, s.correct)
        useSession.getState().bump()
        setResult(next)
      }}
    />
  )
}
