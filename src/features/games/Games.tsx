import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { MathText } from '../../components/MathText'
import { Button, Card, Loading, ProgressBar } from '../../components/ui'
import { SKILLS, skillById } from '../../content/curriculum'
import type { Question, Tier } from '../../domain/types'
import { MathInput } from '../../components/MathInput'
import { WhyPanel } from '../../components/WhyPanel'
import { checkAnswer } from '../../engine/answer/check'
import { toMatchPairs, toSpotMistake, type MatchPair, type SpotMistakeItem } from '../../engine/games/adapter'
import { createRng, randomSeed } from '../../engine/generators/core'
import { generateQuestion } from '../../engine/generators/registry'
import { tiersForStage } from '../../engine/mastery'
import { recordPlay } from '../../services/games'
import { fallDurationMs } from '../../services/practice'
import { getStudentOverview, stageOf } from '../../services/learning'
import { useSession } from '../../state/session'
import { useLive } from '../../state/useLive'

const GAMES = [
  { id: 'falling', name: 'Falling Blocks', icon: '🧱', blurb: 'Type the answer before each block falls into the water. Starts very easy and gets harder.' },
  { id: 'spot', name: 'Spot the Mistake', icon: '🔎', blurb: 'Find the broken step in a worked solution, then pick the fix.' },
  { id: 'match', name: 'Match & Translate', icon: '🔗', blurb: 'Pair each problem or phrase with its value or expression.' },
] as const

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

export function GamesHub() {
  const studentId = useSession((s) => s.userIds.student) ?? ''
  const overview = useLive(() => getStudentOverview(studentId), [studentId])
  const [skill, setSkill] = useState('')
  if (!overview) return <Loading />
  const started = SKILLS.filter((k) => stageOf(overview.progress, k.id) !== 'not_started')
  const chosen = skill || started[0]?.id || SKILLS[0].id
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Mini-games</h1>
      <label className="flex max-w-md flex-col gap-1">
        <span className="font-semibold">Skill to play</span>
        <select className="tap rounded-lg border-2 border-slate-300 bg-white px-2" value={chosen} onChange={(e) => setSkill(e.target.value)}>
          {SKILLS.map((k) => (
            <option key={k.id} value={k.id}>
              {k.name}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-4 md:grid-cols-3">
        {GAMES.map((g) => (
          <Link key={g.id} to={`/student/games/${g.id}?skill=${chosen}`} className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-blue-700">
            <span aria-hidden="true" className="text-4xl">
              {g.icon}
            </span>
            <h2 className="mt-2 text-xl font-bold">{g.name}</h2>
            <p className="text-slate-700">{g.blurb}</p>
          </Link>
        ))}
      </div>
      <p className="text-sm text-slate-700">Games earn half the XP of regular practice. Nothing is ever taken away.</p>
    </div>
  )
}

function useGameSetup() {
  const [params] = useSearchParams()
  const skillId = params.get('skill') ?? SKILLS[0].id
  const studentId = useSession((s) => s.userIds.student) ?? ''
  const overview = useLive(() => getStudentOverview(studentId), [studentId])
  const tiers: Tier[] | null = overview ? tiersForStage(stageOf(overview.progress, skillId)).filter((t) => t !== 'conceptual') : null
  return { skillId, studentId, tiers }
}

function GameFrame({ title, skillId, children }: { title: string; skillId: string; children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <nav className="text-sm">
        <Link to="/student/games" className="text-blue-800 underline">
          Mini-games
        </Link>
      </nav>
      <h1 className="text-2xl font-extrabold">
        {title} <span className="text-lg font-normal text-slate-700">· {skillById(skillId)?.name}</span>
      </h1>
      {children}
    </div>
  )
}

function GameOver({ score, total, xp, onAgain, extra }: { score: number; total: number; xp: number; onAgain(): void; extra?: string }) {
  return (
    <Card>
      <div role="status" className="space-y-3">
        <h2 className="text-2xl font-bold">Game over</h2>
        <p className="text-lg">
          {score} of {total} correct · +{xp} XP{extra && ` · ${extra}`}
        </p>
        <div className="flex gap-3">
          <Button onClick={onAgain}>Play again</Button>
          <Link to="/student/games" className="tap inline-flex items-center rounded-xl border-2 border-slate-300 px-4 font-semibold">
            Choose another game
          </Link>
        </div>
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------- Falling Blocks

const FALL_ITEMS = 10
/** Very easy first, then steadily harder: 3 basic, 4 standard, 3 advanced. */
const FALL_TIERS: Tier[] = ['basic', 'basic', 'basic', 'standard', 'standard', 'standard', 'standard', 'advanced', 'advanced', 'advanced']

function typedQuestion(skillId: string, tier: Tier, rng: ReturnType<typeof createRng>): Question {
  for (let i = 0; i < 12; i++) {
    const q = generateQuestion(skillId, tier, rng)
    if (q.answer.kind === 'math') return q
  }
  return generateQuestion(skillId, 'basic', rng)
}

export function FallingBlocks() {
  const { skillId, studentId, tiers } = useGameSetup()
  const ready = tiers !== null
  const bump = useSession((s) => s.bump)
  const reduced = prefersReducedMotion()
  const [round, setRound] = useState(0)
  const [timed, setTimed] = useState(() => !reduced)
  const [started, setStarted] = useState(false)
  const items = useMemo<Question[]>(() => {
    const rng = createRng(randomSeed())
    return FALL_TIERS.map((t) => typedQuestion(skillId, t, rng))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skillId, round, ready])
  const [idx, setIdx] = useState(0)
  const [y, setY] = useState(0)
  const [value, setValue] = useState('')
  const [score, setScore] = useState(0)
  const [xp, setXp] = useState(0)
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null)
  const [paused, setPaused] = useState(false)
  const [combo, setCombo] = useState(0)
  const [bestCombo, setBestCombo] = useState(0)
  const [shield, setShield] = useState(true)
  const [misses, setMisses] = useState<{ q: Question; typed: string }[]>([])
  const [areaH, setAreaH] = useState(320)
  const lock = useRef(false)
  const yRef = useRef(0)

  const item = items[idx]
  const duration = fallDurationMs(idx)

  // Keep the play area and the answer box on screen together, keypad or not.
  useEffect(() => {
    const fit = () => {
      const kb = window.mathVirtualKeyboard
      const kbH = kb?.visible ? kb.boundingRect.height : 0
      setAreaH(Math.round(Math.max(170, Math.min(340, window.innerHeight - kbH - 230))))
    }
    fit()
    window.addEventListener('resize', fit)
    window.mathVirtualKeyboard?.addEventListener('geometrychange', fit)
    return () => {
      window.removeEventListener('resize', fit)
      window.mathVirtualKeyboard?.removeEventListener('geometrychange', fit)
    }
  }, [])

  async function resolve(correct: boolean, typed: string) {
    if (lock.current || !item) return
    lock.current = true
    const answer = item.answer.kind === 'math' ? item.answer.latex : ''
    if (correct) {
      setScore((s) => s + 1)
      setCombo((c) => {
        setBestCombo((b) => Math.max(b, c + 1))
        return c + 1
      })
      setFlash({ ok: true, text: '✓ Correct!' })
    } else {
      setMisses((m) => [...m, { q: item, typed }])
      const shown = `The answer was $${answer}$.`
      if (shield) {
        setShield(false)
        setFlash({ ok: false, text: `🛡 Shield used, combo safe. ${shown}` })
      } else {
        setCombo(0)
        setFlash({ ok: false, text: `✗ ${shown}` })
      }
    }
    const res = await recordPlay(studentId, { questionId: item.id, skillId: item.skillId, tier: item.tier }, correct)
    setXp((x) => x + res.attempt.xp)
    bump()
    setTimeout(
      () => {
        setIdx((i) => i + 1)
        setY(0)
        yRef.current = 0
        setValue('')
        setFlash(null)
        lock.current = false
      },
      correct ? 700 : 1800,
    )
  }

  function submit() {
    if (!item || flash || paused || !value.trim()) return
    const r = checkAnswer(item.answer, value)
    if (r.verdict === 'invalid') {
      setFlash(null)
      return
    }
    void resolve(r.verdict === 'correct', value)
  }

  // The fall itself: one animation frame at a time, so the block visibly drops.
  useEffect(() => {
    if (!started || !timed || !item || flash || paused) return
    let raf = 0
    let last = performance.now()
    const tick = (t: number) => {
      const dt = t - last
      last = t
      const nv = Math.min(1, yRef.current + dt / duration)
      yRef.current = nv
      setY(nv)
      if (nv >= 1) {
        void resolve(false, '')
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, timed, idx, flash, paused])

  if (!tiers) return <Loading />
  const restart = () => {
    setRound((r) => r + 1)
    setIdx(0)
    setY(0)
    yRef.current = 0
    setValue('')
    setScore(0)
    setXp(0)
    setCombo(0)
    setBestCombo(0)
    setShield(true)
    setPaused(false)
    setMisses([])
    setStarted(false)
  }

  const blockH = 76
  const top = timed ? y * (areaH - blockH - 10) : (areaH - blockH) / 2

  return (
    <GameFrame title="Falling Blocks" skillId={skillId}>
      {!started ? (
        <Card>
          <p className="mb-3 text-lg">
            {FALL_ITEMS} blocks fall one at a time. Type the answer before the block reaches the water. The first ones are very easy and fall slowly; they get harder as you go. Your first mistake is covered by a 🛡 shield, and you can pause any time.
          </p>
          <label className="tap mb-2 flex items-center gap-3">
            <input type="checkbox" className="h-6 w-6" checked={!timed} onChange={(e) => setTimed(!e.target.checked)} />
            <span>
              <strong>No-timer mode</strong> (blocks wait for you)
            </span>
          </label>
          {reduced && <p className="mb-3 text-sm text-slate-700">Your device asks for less motion, so no-timer mode starts on. Untick it to watch the blocks fall.</p>}
          <Button onClick={() => setStarted(true)}>Start</Button>
        </Card>
      ) : !item ? (
        <FallingOver score={score} total={FALL_ITEMS} xp={xp} bestCombo={bestCombo} misses={misses} onAgain={restart} />
      ) : (
        <Card>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              Block {idx + 1} of {FALL_ITEMS} · {TIER_NAME[item.tier]}
            </span>
            <span>
              Score {score} · Combo {combo} (best {bestCombo})
              {shield && <span title="First mistake is free"> · 🛡</span>} · +{xp} XP
            </span>
            {timed && (
              <Button variant="secondary" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
                {paused ? '▶ Resume' : '⏸ Pause'}
              </Button>
            )}
          </div>
          <div
            className="relative overflow-hidden rounded-2xl border-2 border-blue-200 bg-gradient-to-b from-blue-50 via-white to-blue-50"
            style={{ height: areaH }}
          >
            <div
              className={`absolute left-1/2 flex min-w-56 max-w-[90%] items-center justify-center rounded-xl border-2 px-4 text-center text-xl shadow-md will-change-transform ${
                flash ? (flash.ok ? 'border-emerald-600 bg-emerald-50' : 'border-amber-500 bg-amber-50') : 'border-blue-700 bg-white'
              }`}
              style={{ height: blockH, transform: `translate(-50%, ${top}px)` }}
            >
              {paused ? <span>Paused</span> : <MathText text={item.prompt.replace(/^[^$"]*?:\s*/, '')} />}
            </div>
            <div className="wave-water absolute inset-x-0 bottom-0 h-3 bg-blue-300" aria-hidden="true" />
            <p
              role="status"
              className={`absolute inset-x-3 bottom-5 text-center text-lg font-bold ${flash && !flash.ok ? 'text-amber-900' : 'text-emerald-800'}`}
            >
              {flash && <span className="rounded-lg bg-white/90 px-3 py-1 shadow-sm"><MathText text={flash.text} /></span>}
            </p>
          </div>
          {timed && <ProgressBar value={1 - y} label="Time left for this block" className="mt-2" />}
          <p className="sr-only" aria-live="polite">
            {item.prompt.replace(/\$/g, '')}
          </p>
          <div data-answer-area className="mt-3 flex flex-wrap items-stretch gap-2">
            <div className="min-w-0 flex-1">
              <MathInput value={value} onChange={setValue} onSubmit={submit} label="Type your answer" disabled={!!flash || paused} autoFocus />
            </div>
            <Button onClick={submit} disabled={!!flash || paused || !value.trim()}>
              Submit
            </Button>
          </div>
        </Card>
      )}
    </GameFrame>
  )
}

const TIER_NAME: Record<Tier, string> = { basic: 'Easy', standard: 'Medium', advanced: 'Hard', conceptual: 'Concept' }

function FallingOver({
  score,
  total,
  xp,
  bestCombo,
  misses,
  onAgain,
}: {
  score: number
  total: number
  xp: number
  bestCombo: number
  misses: { q: Question; typed: string }[]
  onAgain(): void
}) {
  return (
    <div className="space-y-4">
      <GameOver score={score} total={total} xp={xp} onAgain={onAgain} extra={`Best combo: ${bestCombo}`} />
      {misses.length > 0 && (
        <Card title="Blocks to look at again">
          <ul className="space-y-4">
            {misses.map(({ q, typed }, i) => (
              <li key={i} className="space-y-2 rounded-xl border border-slate-200 p-3">
                <p className="text-lg">
                  <MathText text={q.prompt} />
                </p>
                <p className="text-slate-700">{typed ? <MathText text={`You typed $${typed}$`} /> : 'The block landed before an answer.'}</p>
                <WhyPanel steps={q.solution} answer={q.answer.kind === 'math' ? `$${q.answer.latex}$` : undefined} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- Spot the Mistake

const SPOT_ITEMS = 5

export function SpotTheMistake() {
  const { skillId, studentId, tiers } = useGameSetup()
  const ready = tiers !== null
  const bump = useSession((s) => s.bump)
  const [round, setRound] = useState(0)
  const items = useMemo<SpotMistakeItem[]>(() => {
    if (!tiers) return []
    const rng = createRng(randomSeed())
    const out: SpotMistakeItem[] = []
    for (let i = 0; out.length < SPOT_ITEMS && i < 40; i++) {
      const it = toSpotMistake(generateQuestion(skillId, tiers[i % tiers.length], rng), rng)
      if (it) out.push(it)
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skillId, round, ready])
  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [fix, setFix] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [xp, setXp] = useState(0)
  const item = items[idx]
  if (!tiers) return <Loading />
  if (tiers && items.length === 0)
    return (
      <GameFrame title="Spot the Mistake" skillId={skillId}>
        <Card>This skill has no multi-step solutions to break. Try another skill.</Card>
      </GameFrame>
    )

  const foundStep = picked !== null && picked === item?.brokenIndex
  const done = fix !== null || (picked !== null && !foundStep)

  async function finish(correct: boolean) {
    if (correct) setScore((s) => s + 1)
    const res = await recordPlay(studentId, item, correct)
    setXp((x) => x + res.attempt.xp)
    bump()
  }

  return (
    <GameFrame title="Spot the Mistake" skillId={skillId}>
      {!item ? (
        <GameOver
          score={score}
          total={items.length}
          xp={xp}
          onAgain={() => {
            setRound((r) => r + 1)
            setIdx(0)
            setScore(0)
            setXp(0)
          }}
        />
      ) : (
        <Card>
          <p className="mb-1 text-sm">
            Puzzle {idx + 1} of {items.length} · Score {score}
          </p>
          <p className="mb-3 text-xl">
            <MathText text={item.prompt} />
          </p>
          <p className="mb-2 font-semibold" id="spot-label">
            {picked === null ? 'Tap the step with the mistake:' : foundStep ? 'You found it! Now pick the fix:' : 'Not that step. The highlighted one has the mistake.'}
          </p>
          <ol aria-labelledby="spot-label" className="space-y-2">
            {item.steps.map((s, i) => {
              const isBroken = i === item.brokenIndex
              const reveal = picked !== null && isBroken
              return (
                <li key={i}>
                  <button
                    type="button"
                    disabled={picked !== null}
                    onClick={() => {
                      setPicked(i)
                      if (i !== item.brokenIndex) void finish(false)
                    }}
                    aria-pressed={picked === i}
                    className={`tap w-full rounded-xl border-2 px-4 py-2 text-left text-lg ${reveal ? 'border-amber-500 bg-amber-50' : picked === i ? 'border-slate-500 bg-slate-100' : 'border-slate-300 bg-white hover:bg-slate-50'}`}
                  >
                    <span className="mr-2 font-bold">{i + 1}.</span>
                    <MathText text={s} />
                    {reveal && <span className="ml-2 font-semibold text-amber-900">← mistake here</span>}
                  </button>
                </li>
              )
            })}
          </ol>
          {foundStep && (
            <div className="mt-4 grid gap-2" role="radiogroup" aria-label="Choose the corrected step">
              {item.fixChoices.map((c, i) => (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={fix === i}
                  disabled={fix !== null}
                  onClick={() => {
                    setFix(i)
                    void finish(i === item.fixIndex)
                  }}
                  className={`tap rounded-xl border-2 px-4 py-2 text-left text-lg ${fix !== null && i === item.fixIndex ? 'border-emerald-600 bg-emerald-50' : fix === i ? 'border-slate-500 bg-slate-100' : 'border-slate-300 bg-white'}`}
                >
                  <MathText text={c} />
                  {fix !== null && i === item.fixIndex && <span className="ml-2 font-semibold text-emerald-800">✓ correct fix</span>}
                </button>
              ))}
            </div>
          )}
          <p role="status" className="mt-3 min-h-7 text-lg font-semibold">
            {fix !== null ? (fix === item.fixIndex ? 'Correct! Great detective work.' : 'Close. The correct fix is marked.') : ''}
          </p>
          {done && (
            <Button
              className="mt-2"
              onClick={() => {
                setIdx(idx + 1)
                setPicked(null)
                setFix(null)
              }}
            >
              Next →
            </Button>
          )}
        </Card>
      )}
    </GameFrame>
  )
}

// ---------------------------------------------------------------- Match & Translate

export function MatchTranslate() {
  const { skillId, studentId, tiers } = useGameSetup()
  const ready = tiers !== null
  const bump = useSession((s) => s.bump)
  const [round, setRound] = useState(0)
  const { pairs, rights } = useMemo(() => {
    if (!tiers) return { pairs: [] as MatchPair[], rights: [] as MatchPair[] }
    const rng = createRng(randomSeed())
    const qs = Array.from({ length: 16 }, (_, i) => generateQuestion(skillId, (['basic', 'standard', 'basic', 'advanced'] as Tier[])[i % 4], rng))
    const p = toMatchPairs(qs, 5)
    return { pairs: rng.shuffle(p), rights: rng.shuffle(p) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skillId, round, ready])
  const [left, setLeft] = useState<string | null>(null)
  const [matched, setMatched] = useState<string[]>([])
  const [wrong, setWrong] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [xp, setXp] = useState(0)
  const [msg, setMsg] = useState('')
  if (!tiers) return <Loading />

  async function tryMatch(rightId: string) {
    if (!left) {
      setMsg('Pick an item on the left first.')
      return
    }
    const pair = pairs.find((p) => p.id === left)!
    const correct = left === rightId
    const q = { questionId: pair.id, skillId: pair.skillId, tier: 'basic' as Tier }
    if (correct) {
      setMatched((m) => [...m, left])
      setScore((s) => s + 1)
      setMsg('Matched!')
    } else {
      setWrong(rightId)
      setMsg('Not a match. Try again.')
      setTimeout(() => setWrong(null), 600)
    }
    setLeft(null)
    const res = await recordPlay(studentId, q, correct)
    setXp((x) => x + res.attempt.xp)
    bump()
  }

  const finished = pairs.length > 0 && matched.length === pairs.length
  const cls = (state: 'idle' | 'selected' | 'done' | 'wrong') =>
    `tap w-full rounded-xl border-2 px-3 py-3 text-left text-lg ${
      state === 'done' ? 'border-emerald-600 bg-emerald-50 text-emerald-950' : state === 'selected' ? 'border-blue-700 bg-blue-50' : state === 'wrong' ? 'border-amber-500 bg-amber-50' : 'border-slate-300 bg-white hover:bg-slate-50'
    }`

  return (
    <GameFrame title="Match & Translate" skillId={skillId}>
      {finished ? (
        <GameOver
          score={score}
          total={pairs.length}
          xp={xp}
          onAgain={() => {
            setRound((r) => r + 1)
            setMatched([])
            setScore(0)
            setXp(0)
            setMsg('')
          }}
        />
      ) : (
        <Card>
          <p className="mb-3">Tap an item on the left, then its match on the right.</p>
          <div className="grid grid-cols-2 gap-4">
            <ul className="space-y-2" aria-label="Problems">
              {pairs.map((p) => (
                <li key={p.id}>
                  <button type="button" className={cls(matched.includes(p.id) ? 'done' : left === p.id ? 'selected' : 'idle')} disabled={matched.includes(p.id)} aria-pressed={left === p.id} onClick={() => setLeft(p.id)}>
                    {matched.includes(p.id) && <span aria-hidden="true">✓ </span>}
                    <MathText text={p.left} />
                  </button>
                </li>
              ))}
            </ul>
            <ul className="space-y-2" aria-label="Answers">
              {rights.map((p) => (
                <li key={p.id}>
                  <button type="button" className={cls(matched.includes(p.id) ? 'done' : wrong === p.id ? 'wrong' : 'idle')} disabled={matched.includes(p.id)} onClick={() => tryMatch(p.id)}>
                    {matched.includes(p.id) && <span aria-hidden="true">✓ </span>}
                    <MathText text={p.right} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <p role="status" className="mt-3 min-h-7 font-semibold">
            {msg} {score > 0 && `· +${xp} XP`}
          </p>
        </Card>
      )}
    </GameFrame>
  )
}

export function GameRoute() {
  const { game } = useParams()
  if (game === 'falling') return <FallingBlocks />
  if (game === 'spot') return <SpotTheMistake />
  if (game === 'match') return <MatchTranslate />
  return <GamesHub />
}
