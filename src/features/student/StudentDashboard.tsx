import { Link } from 'react-router-dom'
import { Card, Empty, Loading, ProgressBar, StageBadge, XpBar } from '../../components/ui'
import { daysUntil, formatDate } from '../../lib/format'
import { SKILLS, TOPICS, skillById } from '../../content/curriculum'
import { isRetentionDue, levelForXp } from '../../engine/mastery'
import { now } from '../../lib/clock'
import { assignmentProgress, assignmentsForStudent, getStudentOverview, recommendNext, stageOf } from '../../services/learning'
import { data } from '../../data'
import { leaderboardFor } from '../../services/social'
import { useSession } from '../../state/session'
import { useLive } from '../../state/useLive'
import { BugBankCard, WeeklyGoalCard } from './BugBank'
import { WhaleSays } from '../../components/Whale'

export function StudentDashboard() {
  const studentId = useSession((s) => s.userIds.student) ?? ''
  const view = useLive(async () => {
    const o = await getStudentOverview(studentId)
    if (!o) return null
    const assignments = await assignmentsForStudent(o.student)
    const challenges = (await data.challenges.forStudent(studentId)).filter((c) => c.status === 'pending' && c.opponentId === studentId && c.challengerScore !== null)
    const board = o.student.sectionIds.length ? await leaderboardFor(o.student, 'class', 'math') : null
    return { ...o, assignments, challenges, board }
  }, [studentId])

  if (view === undefined) return <Loading />
  if (view === null) return <Empty>Pick a student in the prototype bar.</Empty>

  const t = now()
  const level = levelForXp(view.totalXp)
  const rec = recommendNext(view.progress, view.assignments, view.attempts, t)
  const due = [...view.progress.values()].filter((p) => isRetentionDue(p, t))
  const activeAssignments = view.assignments.filter((a) => a.dueAt >= t - 3 * 86400000).sort((a, b) => a.dueAt - b.dueAt)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Hi {view.student.firstName}!</h1>
        <WhaleSays size={64}>{rec ? 'Ready for a few problems? One step at a time.' : 'You’ve mastered everything here. Wow.'}</WhaleSays>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <XpBar totalXp={view.totalXp} level={level} />
        </Card>
        <Card title="Recommended next">
          {rec ? (
            <div className="space-y-2">
              <p className="text-lg font-semibold">{skillById(rec.skillId)?.name}</p>
              <p className="text-slate-700">{rec.reason}</p>
              <Link
                to={rec.kind === 'retention' ? `/student/retention/${rec.skillId}` : `/student/skill/${rec.skillId}`}
                className="tap inline-flex items-center rounded-xl bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800"
              >
                {rec.kind === 'retention' ? 'Take the mastery check' : 'Practice now'} →
              </Link>
            </div>
          ) : (
            <p>Everything is mastered. Amazing!</p>
          )}
        </Card>
      </div>

      {due.length > 0 && (
        <Card title={<span>🔒 Mastery checks ready</span>}>
          <ul className="space-y-2">
            {due.map((p) => (
              <li key={p.skillId} className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-lg">{skillById(p.skillId)?.name}</span>
                <Link to={`/student/retention/${p.skillId}`} className="tap inline-flex items-center rounded-xl border-2 border-violet-500 px-3 py-1 font-semibold text-violet-900 hover:bg-violet-50">
                  Start check
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <WeeklyGoalCard studentId={studentId} />
        <BugBankCard studentId={studentId} />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card title="Class ranking">
          {view.board && !view.board.viewerHidden ? (
            <p className="text-lg">
              You’re <strong>#{(view.board.top.find((e) => e.isViewer) ?? view.board.viewer)?.rank ?? '–'}</strong> of {view.board.size} this week as <strong>{view.student.nickname}</strong>.
            </p>
          ) : (
            <p>Rankings are hidden for you.</p>
          )}
          <Link to="/student/rankings" className="mt-2 inline-block font-semibold text-blue-800 underline">
            See rankings
          </Link>
        </Card>
        <Card title="Friend challenges">
          <p className="text-lg">{view.challenges.length ? `${view.challenges.length} challenge(s) waiting for you!` : 'No challenges waiting.'}</p>
          <Link to="/student/challenges" className="mt-2 inline-block font-semibold text-blue-800 underline">
            {view.challenges.length ? 'Play now' : 'Challenge a classmate'}
          </Link>
        </Card>
        <Card title="Mini-games">
          <p className="text-lg">Falling Blocks, Spot the Mistake, Match & Translate.</p>
          <Link to="/student/games" className="mt-2 inline-block font-semibold text-blue-800 underline">
            Play a game
          </Link>
        </Card>
      </div>

      <Card title="Assignments">
        {activeAssignments.length === 0 ? (
          <Empty>No active assignments.</Empty>
        ) : (
          <ul className="space-y-3">
            {activeAssignments.map((a) => {
              const prog = assignmentProgress(a, view.attempts)
              const d = daysUntil(a.dueAt, t)
              return (
                <li key={a.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-lg font-semibold">{a.title}</span>
                    <span className={`text-sm ${d < 0 && !prog.done ? 'font-semibold text-red-800' : 'text-slate-700'}`}>
                      {prog.done ? '✓ Complete' : d < 0 ? `⚠ Past due (${formatDate(a.dueAt)})` : d === 0 ? 'Due today' : `Due in ${d} day${d === 1 ? '' : 's'}`}
                    </span>
                  </div>
                  <ProgressBar value={prog.pct} label={`${a.title} progress`} className="my-2" />
                  <div className="flex flex-wrap gap-2">
                    {a.skillIds.map((k) => (
                      <Link key={k} to={`/student/assignment/${k}`} className="tap inline-flex items-center rounded-lg border-2 border-slate-300 px-3 py-1 hover:bg-slate-50">
                        {skillById(k)?.name}: {Math.min(prog.perSkill[k], a.targetCorrect)}/{a.targetCorrect}
                      </Link>
                    ))}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      <Card title="My skills">
        <div className="space-y-4">
          {TOPICS.map((topic) => (
            <div key={topic.id}>
              <h3 className="mb-2 font-bold text-slate-800">{topic.name}</h3>
              <ul className="grid gap-2 sm:grid-cols-2">
                {SKILLS.filter((k) => k.topicId === topic.id).map((k) => {
                  const p = view.progress.get(k.id)
                  return (
                    <li key={k.id}>
                      <Link to={`/student/skill/${k.id}`} className="tap flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 hover:border-blue-700 hover:bg-blue-50">
                        <span>
                          <span className="block font-semibold">{k.name}</span>
                          <span className="text-sm text-slate-700">
                            {p?.xp ?? 0} XP{p?.reviewRecommended ? ' · review recommended' : ''}
                          </span>
                        </span>
                        <StageBadge stage={stageOf(view.progress, k.id)} />
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
