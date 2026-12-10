import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { MathText } from '../../components/MathText'
import { Button, Card, Loading, ProgressBar } from '../../components/ui'
import { SKILLS, skillById } from '../../content/curriculum'
import type { Tier } from '../../domain/types'
import { toChoiceItem, toMatchPairs, toSpotMistake, type ChoiceItem, type MatchPair, type SpotMistakeItem } from '../../engine/games/adapter'
import { createRng, randomSeed } from '../../engine/generators/core'
import { generateQuestion } from '../../engine/generators/registry'
import { tiersForStage } from '../../engine/mastery'
import { recordPlay } from '../../services/games'
import { fallDurationMs } from '../../services/practice'
import { getStudentOverview, stageOf } from '../../services/learning'
import { useSession } from '../../state/session'
import { useLive } from '../../state/useLive'

const GAMES = [
  { id: 'falling', name: 'Falling Blocks', icon: '🧱', blurb: 'Answer each problem before its block reaches the bottom. Has a no-timer mode.' },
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

function GameOver({ score, total, xp, onAgain }: { score: number; total: number; xp: number; onAgain(): void }) {
  return (
    <Card>
      <div role="status" className="space-y-3">
        <h2 className="text-2xl font-bold">Game over</h2>
        <p className="text-lg">
          {score} of {total} correct · +{xp} XP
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
const AREA = 340
export function FallingBlocks() {
  const { skillId, studentId, tiers } = useGameSetup()
  const ready = tiers !== null
  const bump = useSession((s) => s.bump)
  const [round, setRound] = useState(0)
  const [timed, setTimed] = useState(() => !prefersReducedMotion())
  const [started, setStarted] = useState(false)
  const items = useMemo<ChoiceItem[]>(() => {
    if (!tiers) return []
    const rng = createRng(randomSeed())
    return Array.from({ length: FALL_ITEMS }, (_, i) => toChoiceItem(generateQuestion(skillId, tiers[i % tiers.length], rng), rng))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skillId, round, ready])
  const [idx, setIdx] = useState(0)
  const [y, setY] = useState(0)
  const [score, setScore] = useState(0)
  const [xp, setXp] = useState(0)
  const [flash, setFlash] = useState<string | null>(null)
  const [paused, setPaused] = useState(false)
  const [combo, setCombo] = useState(0)
  const [bestCombo, setBestCombo] = useState(0)
  const [shield, setShield] = useState(true)
  const lock = useRef(false)

  const item = items[idx]
  const duration = fallDurationMs(idx)

  async function resolve(correct: boolean, text: string) {
    if (lock.current || !item) return
    lock.current = true
    if (correct) {
      setScore((s) => s + 1)
      setCombo((c) => {
        setBestCombo((b) => Math.max(b, c + 1))
        return c + 1
      })
      setFlash(text)
    } else if (shield) {
      // First mistake: the shield absorbs it and the combo survives.
      setShield(false)
      setFlash(`🛡 Shield used. Your combo is safe. ${text}`)
    } else {
      setCombo(0)
      setFlash(text)
    }
    const res = await recordPlay(studentId, item, correct)
    setXp((x) => x + res.attempt.xp)
    bump()
    setTimeout(() => {
      setIdx((i) => i + 1)
      setY(0)
      setFlash(null)
      lock.current = false
    }, 700)
  }

  useEffect(() => {
    if (!started || !timed || !item || flash || paused) return
    let raf = 0
    let last = performance.now()
    const tick = (t: number) => {
      const dt = t - last
      last = t
      setY((v) => {
        const nv = v + dt / duration
        if (nv >= 1) {
          void resolve(false, 'The block reached the bottom. Next one!')
          return 1
        }
        return nv
      })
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
    setScore(0)
    setXp(0)
    setCombo(0)
    setBestCombo(0)
    setShield(true)
    setPaused(false)
    setStarted(false)
  }

  return (
    <GameFrame title="Falling Blocks" skillId={skillId}>
      {!started ? (
        <Card>
          <p className="mb-3 text-lg">{FALL_ITEMS} blocks. Tap the right answer before the block lands. The first three fall very slowly, then they speed up gently. Your first mistake is covered by a shield, and you can pause any time.</p>
          <label className="tap mb-4 flex items-center gap-3">
            <input type="checkbox" className="h-6 w-6" checked={!timed} onChange={(e) => setTimed(!e.target.checked)} />
            <span>
              <strong>No-timer mode</strong> (blocks wait for you)
            </span>
          </label>
          <Button onClick={() => setStarted(true)}>Start</Button>
        </Card>
      ) : !item ? (
        <GameOver score={score} total={FALL_ITEMS} xp={xp} onAgain={restart} />
      ) : (
        <Card>
          <div className="mb-2 flex justify-between text-sm">
            <span>
              Block {idx + 1} of {FALL_ITEMS}
            </span>
            <span>
              Score {score} · Combo {combo} (best {bestCombo})
              {shield && <span title="First mistake is free"> · 🛡</span>} · +{xp} XP {timed ? '' : '· no timer'}
            </span>
          </div>
          {timed && (
            <Button variant="secondary" className="mb-2" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
              {paused ? '▶ Resume' : '⏸ Pause'}
            </Button>
          )}
          <div className="relative overflow-hidden rounded-xl border-2 border-slate-300 bg-gradient-to-b from-sky-50 to-white" style={{ height: AREA }}>
            <div
              className="absolute left-1/2 w-72 max-w-[90%] -translate-x-1/2 rounded-xl border-2 border-blue-700 bg-blue-100 p-3 text-center text-xl shadow"
              style={{ top: timed ? y * (AREA - 90) : AREA / 2 - 45 }}
            >
              {paused ? <span>Paused</span> : <MathText text={item.prompt.replace(/^[^$"]*?:\s*/, '')} />}
            </div>
            <div className="absolute inset-x-0 bottom-0 h-2 bg-amber-400" aria-hidden="true" />
          </div>
          {timed && <ProgressBar value={1 - y} label="Time left for this block" className="mt-2" />}
          <p className="sr-only" aria-live="polite">
            {item.prompt.replace(/\$/g, '')}
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {item.choices.map((c, i) => (
              <Button
                key={i}
                variant="secondary"
                className="py-4 text-xl"
                disabled={!!flash || paused}
                onClick={() => resolve(i === item.correctIndex, i === item.correctIndex ? 'Correct!' : 'Not that one. Keep going!')}
              >
                <MathText text={c} />
              </Button>
            ))}
          </div>
          <p role="status" className="mt-2 min-h-7 text-lg font-semibold">
            {flash}
          </p>
        </Card>
      )}
    </GameFrame>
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
