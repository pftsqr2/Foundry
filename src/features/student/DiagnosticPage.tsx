import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, StageBadge } from '../../components/ui'
import { SKILLS, TOPICS, skillById } from '../../content/curriculum'
import type { MasteryStage, Question, Tier } from '../../domain/types'
import { createRng, randomSeed } from '../../engine/generators/core'
import { generateQuestion } from '../../engine/generators/registry'
import { diagnosticPlacement, isCorrectOutcome } from '../../engine/mastery'
import { placeFromDiagnostic } from '../../services/learning'
import { useSession } from '../../state/session'
import { PracticeSession } from './PracticeSession'

const DIAG_TIERS: Tier[] = ['basic', 'standard', 'advanced']

/** Skip-ahead check: three questions per skill, no reference card, no XP; places students at a higher stage. */
export function DiagnosticPage() {
  const studentId = useSession((s) => s.userIds.student) ?? ''
  const bump = useSession((s) => s.bump)
  const navigate = useNavigate()
  const [topics, setTopics] = useState<string[]>(['multiplication', 'fractions'])
  const [questions, setQuestions] = useState<Question[] | null>(null)
  const [placements, setPlacements] = useState<Record<string, MasteryStage> | null>(null)

  if (placements) {
    return (
      <Card title="Your diagnostic results">
        <p className="mb-3 text-lg">Here’s where you start. Skills you already know are moved ahead, so you can spend time where it helps most.</p>
        <ul className="space-y-2">
          {Object.entries(placements).map(([k, st]) => (
            <li key={k} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3">
              <span className="font-semibold">{skillById(k)?.name}</span>
              <StageBadge stage={st} />
            </li>
          ))}
        </ul>
        <Button className="mt-4" onClick={() => navigate('/student')}>
          Go to my dashboard
        </Button>
      </Card>
    )
  }

  if (questions) {
    return (
      <PracticeSession
        studentId={studentId}
        questions={questions}
        context="diagnostic"
        showSolution={false}
        title="Diagnostic check"
        onDone={async (s) => {
          const res: Record<string, MasteryStage> = {}
          const skillIds = [...new Set(questions.map((q) => q.skillId))]
          for (const k of skillIds) {
            const ok = (tier: Tier) => s.results.some((r) => r.question.skillId === k && r.question.tier === tier && isCorrectOutcome(r.graded.outcome))
            res[k] = diagnosticPlacement({ basicCorrect: ok('basic'), standardCorrect: ok('standard'), advancedCorrect: ok('advanced') })
          }
          await placeFromDiagnostic(studentId, res)
          bump()
          setPlacements(res)
        }}
      />
    )
  }

  const count = SKILLS.filter((k) => topics.includes(k.topicId)).length * DIAG_TIERS.length
  return (
    <Card title="Diagnostic check (skip ahead)">
      <p className="mb-3 text-lg">Already know some of this? Answer a few questions per skill and we’ll place you at the right stage. No XP is at stake, and you won’t see reference cards.</p>
      <fieldset className="mb-4">
        <legend className="font-semibold">Topics to check</legend>
        <div className="grid gap-1 sm:grid-cols-2">
          {TOPICS.map((t) => (
            <label key={t.id} className="tap flex items-center gap-2">
              <input type="checkbox" className="h-5 w-5" checked={topics.includes(t.id)} onChange={(e) => setTopics((x) => (e.target.checked ? [...x, t.id] : x.filter((y) => y !== t.id)))} />
              {t.name}
            </label>
          ))}
        </div>
      </fieldset>
      <Button
        disabled={count === 0}
        onClick={() => {
          const rng = createRng(randomSeed())
          setQuestions(SKILLS.filter((k) => topics.includes(k.topicId)).flatMap((k) => DIAG_TIERS.map((tier) => generateQuestion(k.id, tier, rng))))
        }}
      >
        Start ({count} questions)
      </Button>
    </Card>
  )
}
