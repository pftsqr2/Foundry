import { useEffect, useRef, useState } from 'react'
import { MathInput } from '../../components/MathInput'
import { MathText } from '../../components/MathText'
import { Button } from '../../components/ui'
import type { AlmostReason, Outcome, Question } from '../../domain/types'
import { checkAnswer } from '../../engine/answer/check'
import { outcomeFor } from '../../services/learning'

export interface Graded {
  outcome: Outcome
  almostReason: AlmostReason | null
}

type Phase = 'first' | 'retry' | 'done'

const TIER_LABEL = { basic: 'Basic', standard: 'Standard', advanced: 'Advanced', conceptual: 'Concept check' }

/**
 * Render with key={question.id} so state resets per question.
 * One question with the full feedback loop:
 * correct → done; "You're almost there!" → one retry; incorrect → worked solution.
 */
export function QuestionCard({
  question,
  onGraded,
  onNext,
  showSolution = true,
  nextLabel = 'Next question',
}: {
  question: Question
  onGraded(g: Graded): void
  onNext(): void
  showSolution?: boolean
  nextLabel?: string
}) {
  const [phase, setPhase] = useState<Phase>('first')
  const [value, setValue] = useState('')
  const [choice, setChoice] = useState<number | null>(null)
  const [message, setMessage] = useState<{ tone: 'good' | 'almost' | 'calm' | 'info'; text: string } | null>(null)
  const [almostReason, setAlmostReason] = useState<AlmostReason | null>(null)
  const [final, setFinal] = useState<Outcome | null>(null)
  const nextRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (phase === 'done') nextRef.current?.focus()
  }, [phase])

  const usesChoices = question.format === 'multiple_choice' || question.format === 'segment_select'
  const input: string | number = usesChoices ? (choice ?? -1) : value

  function finish(outcome: Outcome, reason: AlmostReason | null) {
    setFinal(outcome)
    setPhase('done')
    onGraded({ outcome, almostReason: reason })
  }

  function submit() {
    if (phase === 'done') return
    if (usesChoices && choice === null) {
      setMessage({ tone: 'info', text: 'Choose an answer first.' })
      return
    }
    const r = checkAnswer(question.answer, input)
    if (r.verdict === 'invalid') {
      setMessage({ tone: 'info', text: 'I couldn’t read that answer. Check that it’s complete, then submit again.' })
      return
    }
    if (phase === 'first') {
      if (r.verdict === 'correct') {
        setMessage({ tone: 'good', text: 'Correct! Nice work.' })
        finish('correct', null)
      } else if (r.verdict === 'almost') {
        setAlmostReason(r.reason ?? null)
        setMessage({ tone: 'almost', text: `You're almost there! ${r.hint ?? ''} Try once more.` })
        setPhase('retry')
      } else {
        setMessage({ tone: 'calm', text: 'Not quite this time, and that’s okay. Here’s how it works:' })
        finish('incorrect', null)
      }
      return
    }
    // second attempt after "almost": graded normally
    const ok = r.verdict === 'correct'
    setMessage(ok ? { tone: 'good', text: 'Yes! You fixed it.' } : { tone: 'calm', text: 'Good effort. Here’s the worked solution:' })
    finish(outcomeFor('almost', ok), almostReason)
  }

  const toneCls = {
    good: 'border-emerald-500 bg-emerald-50 text-emerald-950',
    almost: 'border-amber-500 bg-amber-50 text-amber-950',
    calm: 'border-sky-500 bg-sky-50 text-sky-950',
    info: 'border-slate-400 bg-slate-50 text-slate-900',
  }
  const toneIcon = { good: '✓', almost: '↻', calm: 'ℹ', info: 'ℹ' }

  const body = (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-600">
        <span>{TIER_LABEL[question.tier]}</span>
      </div>
      <p className="text-xl leading-relaxed sm:text-2xl" id={`prompt-${question.id}`}>
        <MathText text={question.prompt} />
      </p>

      {usesChoices ? (
        <div role="radiogroup" aria-labelledby={`prompt-${question.id}`} className="grid gap-2 sm:grid-cols-2">
          {(question.choices ?? question.segments ?? []).map((c, i) => {
            const selected = choice === i
            const isAnswer = phase === 'done' && question.answer.kind !== 'math' && 'correctIndex' in question.answer && question.answer.correctIndex === i
            return (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={phase === 'done'}
                onClick={() => setChoice(i)}
                className={`tap rounded-xl border-2 px-4 py-3 text-left text-lg ${selected ? 'border-blue-700 bg-blue-50' : 'border-slate-300 bg-white hover:bg-slate-50'} ${isAnswer ? 'border-emerald-600' : ''}`}
              >
                <span aria-hidden="true" className="mr-2 font-bold">
                  {selected ? '●' : '○'}
                </span>
                <MathText text={c} />
                {isAnswer && <span className="ml-2 font-semibold text-emerald-800">✓ correct answer</span>}
              </button>
            )
          })}
        </div>
      ) : question.format === 'short_text' ? (
        <input
          className="tap w-full rounded-xl border-2 border-slate-400 px-3 py-2 text-lg"
          value={value}
          aria-label="Your answer"
          disabled={phase === 'done'}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
      ) : (
        <MathInput value={value} onChange={setValue} onSubmit={submit} label="Your answer" disabled={phase === 'done'} autoFocus />
      )}

      <div aria-live="polite" role="status">
        {message && (
          <div className={`rounded-xl border-l-4 p-3 text-lg ${toneCls[message.tone]}`}>
            <span aria-hidden="true" className="mr-2 font-bold">
              {toneIcon[message.tone]}
            </span>
            {message.text}
          </div>
        )}
      </div>

      {phase === 'done' && showSolution && final !== 'correct' && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h3 className="mb-2 font-bold">Worked solution</h3>
          <ol className="list-decimal space-y-1 pl-6 text-lg">
            {question.solution.map((step, i) => (
              <li key={i}>
                <MathText text={step} />
              </li>
            ))}
          </ol>
          {question.answer.kind === 'math' && (
            <p className="mt-2 text-lg">
              Answer: <MathText text={`$${question.answer.latex}$`} />
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        {phase !== 'done' ? (
          <Button onClick={submit}>{phase === 'retry' ? 'Submit again' : 'Submit'}</Button>
        ) : (
          <Button ref={nextRef} onClick={onNext}>
            {nextLabel} →
          </Button>
        )}
      </div>
    </div>
  )

  // Split-pane layout for questions with a shared stimulus (ELA passages later).
  if (question.stimulus) {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <article className="max-h-[70vh] overflow-auto rounded-2xl border border-slate-200 bg-white p-4" aria-label="Reading passage">
          <h3 className="mb-2 text-lg font-bold">{question.stimulus.title}</h3>
          <div className="whitespace-pre-wrap text-lg leading-relaxed">{question.stimulus.body}</div>
        </article>
        <div>{body}</div>
      </div>
    )
  }
  return body
}
