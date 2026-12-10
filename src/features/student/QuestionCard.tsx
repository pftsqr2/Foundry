import { useEffect, useRef, useState } from 'react'
import { MathInput } from '../../components/MathInput'
import { MathText } from '../../components/MathText'
import { Button } from '../../components/ui'
import { WhyPanel } from '../../components/WhyPanel'
import type { AlmostReason, MisconceptionTag, Outcome, Question } from '../../domain/types'
import { checkAnswer } from '../../engine/answer/check'
import { classifyMiss, MISCONCEPTIONS, missFeedback } from '../../engine/misconceptions'
import { outcomeFor } from '../../services/learning'
import { hintLadder } from '../../services/practice'

export interface Graded {
  outcome: Outcome
  almostReason: AlmostReason | null
  misconception: MisconceptionTag | null
  hintsUsed: number
  studentAnswer: string
}

type Phase = 'first' | 'retry' | 'done'

const TIER_LABEL = { basic: 'Basic', standard: 'Standard', advanced: 'Advanced', conceptual: 'Concept check' }

function answerText(q: Question, input: string | number): string {
  if (typeof input === 'number') return (q.choices ?? q.segments ?? [])[input] ?? ''
  return input
}

/**
 * Render with key={question.id} so state resets per question.
 * correct → done; "almost" → one retry; incorrect → worked solution.
 * Feedback stays calm (emerald / amber / slate), never red.
 */
export function QuestionCard({
  question,
  onGraded,
  onNext,
  showSolution = true,
  showHints = true,
  nextLabel = 'Next question',
  label,
  onExplain,
  autoAdvance = true,
}: {
  question: Question
  onGraded(g: Graded): void
  onNext(): void
  showSolution?: boolean
  showHints?: boolean
  nextLabel?: string
  /** Optional badge, e.g. "Warm-up". */
  label?: string
  /** Called when the student sends a free-text explanation (explain items only). */
  onExplain?(text: string): Promise<void> | void
  /** Correct answers move on by themselves after a short beat. */
  autoAdvance?: boolean
}) {
  const [phase, setPhase] = useState<Phase>('first')
  const [value, setValue] = useState('')
  const [choice, setChoice] = useState<number | null>(null)
  const [message, setMessage] = useState<{ tone: 'good' | 'almost' | 'calm' | 'info'; text: string } | null>(null)
  const [almostReason, setAlmostReason] = useState<AlmostReason | null>(null)
  const [tag, setTag] = useState<MisconceptionTag | null>(null)
  const [final, setFinal] = useState<Outcome | null>(null)
  const [hintsShown, setHintsShown] = useState(0)
  const [explainText, setExplainText] = useState('')
  const [explainSent, setExplainSent] = useState(false)
  const nextRef = useRef<HTMLButtonElement>(null)

  const onNextRef = useRef(onNext)
  useEffect(() => {
    onNextRef.current = onNext
  })
  const waitsForExplain = question.itemKind === 'explain' && !!onExplain
  useEffect(() => {
    if (phase !== 'done') return
    nextRef.current?.focus()
    if (autoAdvance && final !== null && final !== 'incorrect' && final !== 'almost_retry_incorrect' && !waitsForExplain) {
      const t = setTimeout(() => onNextRef.current(), 900)
      return () => clearTimeout(t)
    }
  }, [phase, final, autoAdvance, waitsForExplain])

  const usesChoices = question.format === 'multiple_choice' || question.format === 'segment_select'
  const input: string | number = usesChoices ? (choice ?? -1) : value
  const hints = hintLadder(question)
  const isExplain = question.itemKind === 'explain'

  function finish(outcome: Outcome, reason: AlmostReason | null, misconception: MisconceptionTag | null) {
    setFinal(outcome)
    setPhase('done')
    onGraded({ outcome, almostReason: reason, misconception, hintsUsed: hintsShown, studentAnswer: answerText(question, input) })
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
    const missTag = classifyMiss(question, input, r)
    if (phase === 'first') {
      if (r.verdict === 'correct') {
        setMessage({ tone: 'good', text: hintsShown === 0 ? 'Correct! Solved on your own.' : 'Correct! Nice work.' })
        finish('correct', null, null)
      } else if (r.verdict === 'almost') {
        setAlmostReason(r.reason ?? null)
        setTag(missTag)
        const tip = missTag ? MISCONCEPTIONS[missTag].tip : (r.hint ?? '')
        setMessage({ tone: 'almost', text: `You're almost there! ${tip}` })
        setPhase('retry')
      } else {
        setMessage({ tone: 'calm', text: missFeedback(missTag) })
        setTag(missTag)
        finish('incorrect', null, missTag)
      }
      return
    }
    // second attempt after "almost": graded normally
    const ok = r.verdict === 'correct'
    setMessage(ok ? { tone: 'good', text: 'Yes! You fixed it.' } : { tone: 'calm', text: 'Good effort. Tap “Why?” to see it step by step.' })
    if (!ok && missTag && missTag !== 'other') setTag(missTag)
    finish(outcomeFor('almost', ok), almostReason, ok ? tag : (missTag ?? tag))
  }

  async function sendExplanation() {
    if (!onExplain || !explainText.trim()) return
    await onExplain(explainText.trim())
    setExplainSent(true)
  }

  const toneCls = {
    good: 'border-emerald-500 bg-emerald-50 text-emerald-950',
    almost: 'border-amber-500 bg-amber-50 text-amber-950',
    calm: 'border-slate-400 bg-slate-50 text-slate-900',
    info: 'border-slate-400 bg-slate-50 text-slate-900',
  }
  const toneIcon = { good: '✓', almost: '↻', calm: '✗', info: 'ℹ' }

  const body = (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-600">
        <span>{TIER_LABEL[question.tier]}</span>
        {isExplain && <span className="rounded-full bg-violet-100 px-2 py-0.5 normal-case tracking-normal text-violet-900">Explain it simply</span>}
        {label && <span className="rounded-full bg-sky-100 px-2 py-0.5 normal-case tracking-normal text-sky-900">{label}</span>}
      </div>
      <p className="text-xl leading-relaxed sm:text-2xl" id={`prompt-${question.id}`}>
        <MathText text={question.prompt} />
      </p>

      {showHints && phase !== 'done' && (
        <div className="space-y-2">
          {hints.slice(0, hintsShown).map((h, i) => (
            <p key={i} className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-base text-sky-950">
              <span className="font-semibold">Hint {i + 1}: </span>
              <MathText text={h} />
            </p>
          ))}
          {hintsShown < hints.length && (
            <button type="button" className="tap text-base font-semibold text-blue-800 underline" onClick={() => setHintsShown((n) => n + 1)}>
              💡 Need a hint? ({hintsShown + 1} of {hints.length})
            </button>
          )}
          {hintsShown === 0 && <p className="text-sm text-slate-600">Hints never cost XP. Solving without one earns a small solo bonus.</p>}
        </div>
      )}

      <div data-answer-area className="space-y-4">
        {usesChoices ? (
          <div role="radiogroup" aria-labelledby={`prompt-${question.id}`} className="grid gap-2 sm:grid-cols-2">
            {(question.choices ?? question.segments ?? []).map((c, i) => {
              const selected = choice === i
              const isAnswer = phase === 'done' && question.answer.kind !== 'math' && 'correctIndex' in question.answer && question.answer.correctIndex === i
              const wrongPick = phase === 'done' && selected && !isAnswer
              return (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={phase === 'done'}
                  onClick={() => setChoice(i)}
                  className={`tap rounded-xl border-2 px-4 py-3 text-left text-lg ${selected ? 'border-blue-700 bg-blue-50' : 'border-slate-300 bg-white hover:bg-slate-50'} ${isAnswer ? 'border-emerald-600 bg-emerald-50' : ''} ${wrongPick ? 'border-amber-500 bg-amber-50' : ''}`}
                >
                  <span aria-hidden="true" className="mr-2 font-bold">
                    {selected ? '●' : '○'}
                  </span>
                  <MathText text={c} />
                  {isAnswer && <span className="ml-2 font-semibold text-emerald-800">✓ correct answer</span>}
                  {wrongPick && <span className="ml-2 font-semibold text-amber-900">✗ your pick</span>}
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

      {phase === 'done' && showSolution && final !== 'correct' && final !== 'almost_retry_correct' && (
        <WhyPanel steps={question.solution} answer={question.answer.kind === 'math' ? `$${question.answer.latex}$` : undefined} tag={tag} />
      )}

      {phase === 'done' && isExplain && onExplain && (
        <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
          <label htmlFor={`explain-${question.id}`} className="font-semibold text-violet-950">
            Optional: explain it in your own words, like you would to a 5-year-old.
          </label>
          {explainSent ? (
            <p className="mt-2 text-violet-950">✓ Sent to your teacher. Thanks!</p>
          ) : (
            <>
              <textarea
                id={`explain-${question.id}`}
                className="mt-2 w-full rounded-lg border-2 border-violet-300 p-2 text-lg"
                rows={3}
                maxLength={600}
                value={explainText}
                onChange={(e) => setExplainText(e.target.value)}
              />
              <Button variant="secondary" onClick={sendExplanation} disabled={!explainText.trim()}>
                Send to my teacher
              </Button>
            </>
          )}
        </div>
      )}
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
