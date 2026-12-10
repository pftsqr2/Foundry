import { useState } from 'react'
import { Button, Card, Empty, Loading, ProgressBar, StageBadge } from '../../components/ui'
import { skillById } from '../../content/curriculum'
import { data } from '../../data'
import { levelForXp } from '../../engine/mastery'
import { now } from '../../lib/clock'
import { formatDate } from '../../lib/format'
import { assignmentProgress, assignmentsForStudent } from '../../services/learning'
import { audit, redeemInvite } from '../../services/school'
import { useSession } from '../../state/session'
import { useLive } from '../../state/useLive'
import { StudentProgressTable } from '../teacher/TeacherPages'

const OUTCOME_LABEL = {
  correct: '✓ Correct',
  almost_retry_correct: '✓ Fixed on retry',
  almost_retry_incorrect: '↻ Almost',
  incorrect: '✕ Not yet',
}

/** Read-only view of linked children only. */
export function ParentHome() {
  const parentId = useSession((s) => s.userIds.parent) ?? ''
  const bump = useSession((s) => s.bump)
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const view = useLive(async () => {
    const parent = await data.parents.get(parentId)
    if (!parent) return null
    const children = await Promise.all(
      parent.linkedStudentIds.map(async (id) => {
        const student = await data.students.get(id)
        if (!student) return null
        const [progress, attempts, assignments] = await Promise.all([data.progress.forStudent(id), data.attempts.forStudent(id), assignmentsForStudent(student)])
        await audit(parentId, 'parent', 'view_student', 'student', id)
        return { student, progress, attempts, assignments }
      }),
    )
    return { parent, children: children.filter((c) => c !== null) }
  }, [parentId])
  if (view === undefined) return <Loading />
  if (view === null) return <Empty>Pick a parent in the prototype bar.</Empty>
  const t = now()

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Hello, {view.parent.displayName.replace(/ \(.*\)$/, '')}</h1>
      <Card title="Link a child">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            const r = await redeemInvite(parentId, code)
            setMsg(r.ok ? { ok: true, text: `Linked to ${r.student.firstName}.` } : { ok: false, text: r.message })
            if (r.ok) {
              setCode('')
              bump()
            }
          }}
        >
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Invite code from the teacher or school</span>
            <input
              className="tap w-48 rounded-lg border-2 border-slate-300 px-2 font-mono text-lg uppercase tracking-widest"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              maxLength={8}
              autoComplete="off"
              required
            />
          </label>
          <Button type="submit">Link</Button>
        </form>
        {msg && (
          <p role="status" className={`mt-2 font-semibold ${msg.ok ? 'text-emerald-800' : 'text-red-800'}`}>
            {msg.ok ? '✓ ' : '⚠ '}
            {msg.text}
          </p>
        )}
      </Card>

      {view.children.length === 0 && <Empty>No children linked yet. Enter an invite code above.</Empty>}

      {view.children.map((c) => {
        const total = c.progress.reduce((s, p) => s + p.xp, 0)
        const lvl = levelForXp(total)
        const recent = [...c.attempts].sort((a, b) => b.at - a.at).slice(0, 8)
        const mastered = c.progress.filter((p) => p.stage === 'mastered' || p.stage === 'locked')
        return (
          <section key={c.student.id} className="space-y-3" aria-label={`${c.student.firstName}'s progress`}>
            <h2 className="text-xl font-bold">
              {c.student.firstName} {c.student.lastName} · grade {c.student.grade}
            </h2>
            <div className="grid gap-4 lg:grid-cols-3">
              <Card>
                <p className="text-2xl font-extrabold">Level {lvl.level}</p>
                <ProgressBar value={lvl.progress} label={`${c.student.firstName}'s level progress`} className="my-2" />
                <p className="text-slate-700">{total} XP total</p>
                <p className="mt-2">
                  Mastered skills: <strong>{mastered.length}</strong>
                </p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {mastered.map((p) => (
                    <span key={p.skillId} className="text-sm">
                      <StageBadge stage={p.stage} /> {skillById(p.skillId)?.name}
                    </span>
                  ))}
                </div>
              </Card>
              <Card title="Recent activity" className="lg:col-span-2">
                {recent.length === 0 ? (
                  <Empty>No practice yet.</Empty>
                ) : (
                  <ul className="text-sm">
                    {recent.map((a) => (
                      <li key={a.id} className="flex justify-between gap-2 border-t py-1">
                        <span>
                          {formatDate(a.at)} · {skillById(a.skillId)?.name} · {a.context}
                        </span>
                        <span>{OUTCOME_LABEL[a.outcome]}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
            <Card title="Assignments">
              {c.assignments.length === 0 ? (
                <Empty>No assignments.</Empty>
              ) : (
                <ul className="space-y-1">
                  {c.assignments.map((a) => {
                    const p = assignmentProgress(a, c.attempts)
                    return (
                      <li key={a.id} className="flex flex-wrap justify-between gap-2">
                        <span>{a.title}</span>
                        <span>
                          {p.done ? '✓ Complete' : `${Math.round(p.pct * 100)}% done`} · {a.dueAt < t ? 'was due' : 'due'} {formatDate(a.dueAt)}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
            <StudentProgressTable progress={c.progress} attempts={c.attempts} />
          </section>
        )
      })}
    </div>
  )
}
