import { useEffect, useMemo, useRef, useState } from 'react'
import { MathText } from '../../components/MathText'
import { Button, Card, Empty, Loading, ProgressBar } from '../../components/ui'
import { SKILLS, skillById } from '../../content/curriculum'
import { data } from '../../data'
import type { Challenge, RankingScope, Student, Subject } from '../../domain/types'
import { toChoiceItem, type ChoiceItem } from '../../engine/games/adapter'
import { WhyPanel } from '../../components/WhyPanel'
import { createRng, randomSeed } from '../../engine/generators/core'
import { generateQuestion } from '../../engine/generators/registry'
import { isAcceptableCustomNickname, nicknameOptions } from '../../engine/nicknames'
import { allowedScopes, defaultScope } from '../../engine/rankings'
import { formatDate } from '../../lib/format'
import { recordPlay } from '../../services/games'
import {
  challengeOpponents,
  completeChallenge,
  createChallenge,
  declineChallenge,
  leaderboardFor,
  opponentAccuracy,
  personalWeeks,
  updateStudentPrefs,
} from '../../services/social'
import { useSession } from '../../state/session'
import { useLive } from '../../state/useLive'

function useStudent() {
  const id = useSession((s) => s.userIds.student) ?? ''
  return useLive(() => data.students.get(id).then((s) => s ?? null), [id])
}

const SCOPE_LABEL: Record<RankingScope, string> = { individual: 'Individual', class: 'Class', school: 'School', global: 'Global' }

// ---------------------------------------------------------------- Rankings

export function RankingsPage() {
  const student = useStudent()
  const ctx = useLive(async () => {
    if (!student) return null
    const school = student.schoolId ? await data.schools.get(student.schoolId) : undefined
    const section = student.sectionIds[0] ? await data.sections.get(student.sectionIds[0]) : undefined
    const settings = school?.settings ?? { defaultRankingScope: 'class' as RankingScope, allowGlobalRankings: false }
    return { settings, classDefault: section?.defaultRankingScope ?? null }
  }, [student?.id])
  const [scope, setScope] = useState<RankingScope | null>(null)
  const [subject, setSubject] = useState<Subject>('math')
  const effective = scope ?? (ctx ? defaultScope(ctx.settings, ctx.classDefault) : null)
  const board = useLive(async () => {
    if (!student || !effective) return null
    if (effective === 'individual') return { kind: 'individual' as const, weeks: await personalWeeks(student.id, subject) }
    return { kind: 'shared' as const, board: await leaderboardFor(student, effective, subject) }
  }, [student?.id, effective, subject])

  if (!student || !ctx || !effective) return <Loading />
  const scopes = allowedScopes(ctx.settings)

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Rankings</h1>
      <p className="text-slate-700">Ranked by XP earned this week, so steady effort counts. Everyone appears by nickname only.</p>
      <div className="flex flex-wrap gap-4">
        <div role="group" aria-label="Ranking scope" className="flex flex-wrap gap-2">
          {scopes.map((s) => (
            <button key={s} type="button" aria-pressed={effective === s} onClick={() => setScope(s)} className={`tap rounded-xl px-4 font-semibold ${effective === s ? 'bg-blue-700 text-white' : 'border-2 border-slate-300 bg-white'}`}>
              {SCOPE_LABEL[s]}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2">
          <span className="font-semibold">Subject</span>
          <select className="tap rounded-lg border-2 border-slate-300 bg-white px-2" value={subject} onChange={(e) => setSubject(e.target.value as Subject)}>
            <option value="math">Math</option>
            <option value="ela">ELA (coming soon)</option>
          </select>
        </label>
      </div>
      {!board ? (
        <Loading />
      ) : board.kind === 'individual' ? (
        <Card title="My XP by week">
          <ul className="space-y-2">
            {board.weeks.map((w) => {
              const max = Math.max(1, ...board.weeks.map((x) => x.xp))
              return (
                <li key={w.label} className="grid grid-cols-[6rem_1fr_4rem] items-center gap-2">
                  <span className="text-sm">{w.label}</span>
                  <div className="h-5 rounded bg-slate-100">
                    <div className="h-5 rounded bg-blue-700" style={{ width: `${(w.xp / max) * 100}%` }} />
                  </div>
                  <span className="text-right text-sm font-semibold">{w.xp} XP</span>
                </li>
              )
            })}
          </ul>
        </Card>
      ) : (
        <Card title={`${SCOPE_LABEL[effective]} · top ${board.board.top.length}`}>
          {board.board.viewerHidden && (
            <p className="mb-3 rounded-lg bg-slate-50 p-2 text-sm">You’ve chosen not to appear in rankings. You can change this in My profile.</p>
          )}
          {board.board.top.length === 0 ? (
            <Empty>No one to show yet.</Empty>
          ) : (
            <ol className="space-y-2">
              {board.board.top.map((e) => (
                <li key={e.studentId} className={`flex items-center justify-between rounded-xl border-2 px-4 py-2 ${e.isViewer ? 'border-blue-700 bg-blue-50' : 'border-slate-200'}`}>
                  <span className="text-lg">
                    <span className="mr-3 font-extrabold">#{e.rank}</span>
                    {e.nickname}
                    {e.isViewer && <strong> (you)</strong>}
                  </span>
                  <span className="font-semibold">{e.value} XP</span>
                </li>
              ))}
            </ol>
          )}
          {board.board.viewer && (
            <>
              <p className="my-2 text-center text-slate-500" aria-hidden="true">
                ⋯
              </p>
              <div className="flex items-center justify-between rounded-xl border-2 border-blue-700 bg-blue-50 px-4 py-2">
                <span className="text-lg">
                  <span className="mr-3 font-extrabold">#{board.board.viewer.rank}</span>
                  {board.board.viewer.nickname} <strong>(you)</strong>
                </span>
                <span className="font-semibold">{board.board.viewer.value} XP</span>
              </div>
            </>
          )}
        </Card>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- Duel player (shared by Live and Beat the Score)

const DUEL_LEN = 5

function seedFrom(id: string): number {
  let h = 2166136261
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return h >>> 0
}

function Duel({
  studentId,
  skillId,
  seed,
  live,
  opponentName,
  target,
  onFinish,
}: {
  studentId: string
  skillId: string
  seed: number
  live?: { accuracy: number }
  opponentName: string
  target?: number | null
  onFinish(score: number, opponentScore: number | null): void
}) {
  const bump = useSession((s) => s.bump)
  const items = useMemo<ChoiceItem[]>(() => {
    const rng = createRng(seed)
    return Array.from({ length: DUEL_LEN }, (_, i) => toChoiceItem(generateQuestion(skillId, i < 2 ? 'basic' : 'standard', rng), rng))
  }, [skillId, seed])
  const [idx, setIdx] = useState(0)
  const [score, setScore] = useState(0)
  const [bot, setBot] = useState({ answered: 0, score: 0 })
  const [flash, setFlash] = useState('')
  const [picked, setPicked] = useState<number | null>(null)
  const finished = useRef(false)

  // Simulated real-time opponent.
  useEffect(() => {
    if (!live) return
    const rng = createRng(seed + 1)
    let timer: ReturnType<typeof setTimeout>
    const step = (n: number) => {
      if (n >= DUEL_LEN) return
      timer = setTimeout(() => {
        setBot((b) => ({ answered: b.answered + 1, score: b.score + (rng.next() < live.accuracy ? 1 : 0) }))
        step(n + 1)
      }, 2500 + rng.next() * 4500)
    }
    step(0)
    return () => clearTimeout(timer)
  }, [live, seed])

  const done = idx >= DUEL_LEN
  useEffect(() => {
    if (finished.current || !done) return
    if (live && bot.answered < DUEL_LEN) return
    finished.current = true
    onFinish(score, live ? bot.score : null)
  }, [done, bot, live, score, onFinish])

  function nextItem() {
    setPicked(null)
    setFlash('')
    setIdx((n) => n + 1)
  }

  async function answer(i: number) {
    if (picked !== null) return
    const it = items[idx]
    const ok = i === it.correctIndex
    setPicked(i)
    if (ok) {
      setScore((s) => s + 1)
      setFlash('✓ Correct!')
      setTimeout(nextItem, 700)
    } else {
      setFlash('✗ Not that one. Tap “Why?” to see the steps, or keep going.')
    }
    await recordPlay(studentId, it, ok, 'challenge')
    bump()
  }

  const it = items[idx]
  return (
    <Card>
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <div>
          <p className="font-semibold">You: {score}</p>
          <ProgressBar value={idx / DUEL_LEN} label="Your progress" />
        </div>
        <div>
          {live ? (
            <>
              <p className="font-semibold">
                {opponentName}: {bot.score}
              </p>
              <ProgressBar value={bot.answered / DUEL_LEN} label={`${opponentName}'s progress`} />
            </>
          ) : (
            <p className="font-semibold">
              Target to beat: {target ?? '–'} / {DUEL_LEN}
            </p>
          )}
        </div>
      </div>
      {it ? (
        <>
          <p className="mb-3 text-xl">
            <MathText text={it.prompt} />
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            {it.choices.map((c, i) => {
              const answered = picked !== null
              const isRight = answered && i === it.correctIndex
              const isWrongPick = answered && i === picked && i !== it.correctIndex
              return (
                <Button
                  key={`${idx}-${i}`}
                  variant="secondary"
                  className={`py-4 text-xl ${isRight ? '!border-emerald-600 !bg-emerald-50' : ''} ${isWrongPick ? '!border-amber-500 !bg-amber-50' : ''}`}
                  aria-disabled={answered}
                  onClick={() => answer(i)}
                >
                  {isRight && <span aria-label="correct">✓</span>}
                  {isWrongPick && <span aria-label="your pick, not correct">✗</span>}
                  <MathText text={c} />
                </Button>
              )
            })}
          </div>
          {picked !== null && picked !== it.correctIndex && (
            <div className="mt-3 space-y-3">
              <WhyPanel key={idx} steps={it.solution} answer={it.answerText} tag={it.mistakeTags[picked]} />
              <Button onClick={nextItem}>{idx + 1 >= DUEL_LEN ? 'Finish' : 'Next question'} →</Button>
            </div>
          )}
        </>
      ) : (
        <p role="status" className="text-lg">
          Waiting for {opponentName} to finish…
        </p>
      )}
      <p role="status" className="mt-2 min-h-7 font-semibold">
        {flash}
      </p>
    </Card>
  )
}

// ---------------------------------------------------------------- Challenges page

type Active = { mode: 'live' | 'beat-create' | 'beat-answer'; challenge: Challenge; opponent: Student; accuracy?: number }

export function ChallengesPage() {
  const student = useStudent()
  const bump = useSession((s) => s.bump)
  const view = useLive(async () => {
    if (!student) return null
    const [opponents, list, all] = await Promise.all([challengeOpponents(student), data.challenges.forStudent(student.id), data.students.list()])
    return { opponents, list, nick: (id: string) => all.find((s) => s.id === id)?.nickname ?? 'someone' }
  }, [student?.id, student?.challengeOptIn])
  const [opponent, setOpponent] = useState('')
  const [skill, setSkill] = useState(SKILLS[0].id)
  const [active, setActive] = useState<Active | null>(null)
  const [result, setResult] = useState<string | null>(null)

  if (!student || !view) return <Loading />

  if (!student.challengeOptIn) {
    return (
      <Card title="Friend challenges">
        <p className="mb-3">Challenges are off for you. Turn them on to challenge classmates at your school who have also opted in.</p>
        <Button
          onClick={async () => {
            await updateStudentPrefs(student.id, { challengeOptIn: true })
            bump()
          }}
        >
          Turn on challenges
        </Button>
      </Card>
    )
  }

  if (active) {
    const opp = active.opponent.nickname
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-extrabold">
          {active.mode === 'live' ? 'Live duel' : 'Beat the Score'} vs {active.mode === 'beat-answer' ? view.nick(active.challenge.challengerId) : opp}
        </h1>
        <Duel
          studentId={student.id}
          skillId={active.challenge.skillId}
          seed={seedFrom(active.challenge.id)}
          live={active.mode === 'live' ? { accuracy: active.accuracy ?? 0.6 } : undefined}
          opponentName={opp}
          target={active.mode === 'beat-answer' ? active.challenge.challengerScore : null}
          onFinish={async (mine, theirs) => {
            const c = active.challenge
            if (active.mode === 'live') {
              await data.challenges.put({ ...c, challengerScore: mine, opponentScore: theirs, status: 'complete' })
              setResult(mine > (theirs ?? 0) ? `You won ${mine}–${theirs}! 🎉` : mine === theirs ? `A tie, ${mine}–${theirs}. Well played!` : `${opp} won ${theirs}–${mine}. Great effort. Rematch?`)
            } else if (active.mode === 'beat-create') {
              await data.challenges.put({ ...c, challengerScore: mine })
              setResult(`Score sent! ${opp} will try to beat ${mine}/${DUEL_LEN}.`)
            } else {
              await completeChallenge(c.id, mine)
              const target = c.challengerScore ?? 0
              setResult(mine > target ? `You beat the score: ${mine} vs ${target}! 🎉` : mine === target ? `You matched it: ${mine} vs ${target}.` : `Not this time: ${mine} vs ${target}. Keep practicing!`)
            }
            setActive(null)
            bump()
          }}
        />
      </div>
    )
  }

  const incoming = view.list.filter((c) => c.status === 'pending' && c.opponentId === student.id && c.challengerScore !== null)
  const history = view.list.filter((c) => c.status === 'complete').slice(0, 8)

  async function start(mode: 'live' | 'beat') {
    const opp = view!.opponents.find((o) => o.id === opponent)
    if (!opp) return
    const c = await createChallenge({ subject: 'math', mode, skillId: skill, challengerId: student!.id, opponentId: opp.id, challengerScore: null })
    setResult(null)
    setActive({ mode: mode === 'live' ? 'live' : 'beat-create', challenge: c, opponent: opp, accuracy: await opponentAccuracy(opp.id, skill) })
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Friend challenges</h1>
      {result && (
        <p role="status" className="rounded-xl border-l-4 border-blue-700 bg-blue-50 p-3 text-lg font-semibold">
          {result}
        </p>
      )}
      {incoming.length > 0 && (
        <Card title="Challenges for you">
          <ul className="space-y-2">
            {incoming.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>{view.nick(c.challengerId)}</strong> scored {c.challengerScore}/{DUEL_LEN} on {skillById(c.skillId)?.name}. Beat it!
                </span>
                <span className="flex gap-2">
                  <Button
                    onClick={async () => {
                      const opp = await data.students.get(c.challengerId)
                      if (opp) setActive({ mode: 'beat-answer', challenge: c, opponent: opp })
                    }}
                  >
                    Play
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      await declineChallenge(c.id)
                      bump()
                    }}
                  >
                    Not now
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card title="Start a challenge">
        {view.opponents.length === 0 ? (
          <Empty>No classmates at your school have challenges turned on yet.</Empty>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-semibold">Opponent (nickname)</span>
                <select className="tap rounded-lg border-2 border-slate-300 bg-white px-2" value={opponent} onChange={(e) => setOpponent(e.target.value)}>
                  <option value="">Choose…</option>
                  {view.opponents.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.nickname}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-semibold">Skill</span>
                <select className="tap rounded-lg border-2 border-slate-300 bg-white px-2" value={skill} onChange={(e) => setSkill(e.target.value)}>
                  {SKILLS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button disabled={!opponent} onClick={() => start('live')}>
                ⚡ Live duel
              </Button>
              <Button variant="secondary" disabled={!opponent} onClick={() => start('beat')}>
                🎯 Beat the Score
              </Button>
            </div>
            <p className="text-sm text-slate-700">Live duels are simulated in this prototype: your opponent’s answers are generated from their practice history.</p>
          </div>
        )}
      </Card>
      <Card title="Recent results">
        {history.length === 0 ? (
          <Empty>No finished challenges yet.</Empty>
        ) : (
          <ul className="text-sm">
            {history.map((c) => (
              <li key={c.id} className="border-t py-1">
                {formatDate(c.createdAt)} · {c.mode === 'live' ? 'Live' : 'Beat the Score'} · {view.nick(c.challengerId)} {c.challengerScore} – {c.opponentScore} {view.nick(c.opponentId)} · {skillById(c.skillId)?.name}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------- Profile: nickname & privacy

export function ProfilePage() {
  const student = useStudent()
  const bump = useSession((s) => s.bump)
  const [custom, setCustom] = useState('')
  const [msg, setMsg] = useState('')
  const [seed, setSeed] = useState(() => randomSeed())
  const others = useLive(() => data.students.list().then((l) => new Set(l.map((s) => s.nickname))), [])
  if (!student || !others) return <Loading />
  const options = nicknameOptions(createRng(seed), others)
  const save = async (patch: Parameters<typeof updateStudentPrefs>[1], text: string) => {
    await updateStudentPrefs(student.id, patch)
    setMsg(text)
    bump()
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">My profile</h1>
      <p role="status" className="min-h-6 font-semibold text-emerald-800">
        {msg}
      </p>
      <Card title="Nickname">
        <p className="mb-3">
          Your nickname is <strong className="text-xl">{student.nickname}</strong>. Rankings and challenges only ever show nicknames, never real names.
        </p>
        <p className="mb-2 font-semibold">Pick a new one:</p>
        <div className="mb-3 flex flex-wrap gap-2">
          {options.map((o) => (
            <Button key={o} variant="secondary" onClick={() => save({ nickname: o, nicknameStatus: 'generated' }, `Nickname changed to ${o}.`)}>
              {o}
            </Button>
          ))}
          <Button variant="ghost" onClick={() => setSeed(randomSeed())}>
            ↻ More ideas
          </Button>
        </div>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!isAcceptableCustomNickname(custom)) {
              setMsg('Use 3–20 letters or numbers, starting with a letter.')
              return
            }
            void save({ pendingNickname: custom, nicknameStatus: 'pending' }, 'Sent to your teacher for approval.')
            setCustom('')
          }}
        >
          <label className="flex flex-col gap-1">
            <span>Or request your own (a teacher approves it)</span>
            <input className="tap rounded-lg border-2 border-slate-300 px-2" value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={20} />
          </label>
          <Button type="submit" variant="secondary">
            Request
          </Button>
        </form>
        {student.pendingNickname && <p className="mt-2 text-sm">Waiting for approval: {student.pendingNickname}</p>}
      </Card>
      <Card title="Privacy">
        <label className="tap mb-2 flex items-center gap-3">
          <input type="checkbox" className="h-6 w-6" checked={student.rankingOptIn} onChange={(e) => save({ rankingOptIn: e.target.checked }, e.target.checked ? 'You appear in rankings.' : 'You are hidden from rankings.')} />
          Show me (by nickname) in shared rankings
        </label>
        <label className="tap flex items-center gap-3">
          <input type="checkbox" className="h-6 w-6" checked={student.challengeOptIn} onChange={(e) => save({ challengeOptIn: e.target.checked }, e.target.checked ? 'Challenges turned on.' : 'Challenges turned off.')} />
          Allow friend challenges from my school
        </label>
      </Card>
    </div>
  )
}
