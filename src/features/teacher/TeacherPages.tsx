import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CsvImporter } from '../../components/CsvImporter'
import { Button, Card, Empty, Loading, StageBadge } from '../../components/ui'
import { STAGE_LABEL } from '../../config/learning'
import { SKILLS, skillById } from '../../content/curriculum'
import { data } from '../../data'
import type { ClassSection, MasteryStage, RankingScope, Teacher } from '../../domain/types'
import { stageRank } from '../../engine/mastery'
import { now } from '../../lib/clock'
import { daysUntil, formatDate } from '../../lib/format'
import { assignmentProgress } from '../../services/learning'
import {
  accuracy,
  audit,
  claimTeacher,
  createAssignment,
  createInvite,
  decideNickname,
  errorBreakdown,
  findClaimableTeacher,
  importTeacherRoster,
  resolveDuplicate,
  setSectionRankingDefault,
  teacherStudents,
  weeklyXp,
} from '../../services/school'
import { useSession } from '../../state/session'
import { useLive } from '../../state/useLive'
import type { MisconceptionTag } from '../../domain/types'
import { MISCONCEPTIONS } from '../../engine/misconceptions'

function topMisconception(m: Partial<Record<MisconceptionTag, number>>): string {
  const top = (Object.entries(m) as [MisconceptionTag, number][]).filter(([k]) => k !== 'other').sort((x, y) => y[1] - x[1])[0]
  return top ? `${MISCONCEPTIONS[top[0]].label} (${top[1]})` : '–'
}

function useTeacher() {
  const id = useSession((s) => s.userIds.teacher) ?? ''
  return useLive(() => data.teachers.get(id).then((t) => t ?? null), [id])
}

function ClaimFlow({ teacher }: { teacher: Teacher }) {
  const bump = useSession((s) => s.bump)
  const [email, setEmail] = useState(teacher.schoolEmail)
  const [match, setMatch] = useState<{ teacher: Teacher; sections: ClassSection[] } | null | undefined>(undefined)
  const [displayName, setDisplayName] = useState(`Ms. ${teacher.lastName}`)
  const [picked, setPicked] = useState<string[]>([])

  if (match === undefined || match === null) {
    return (
      <Card title="Welcome! Let’s find your classes">
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault()
            const m = await findClaimableTeacher(email)
            setMatch(m && m.teacher.id === teacher.id ? m : null)
            if (m) setPicked(m.sections.map((s) => s.id))
          }}
        >
          <p className="text-slate-700">
            We match you to your school’s directory by your school email (the same address as your Google Workspace account). In this prototype, sign-in is simulated.
          </p>
          <label className="flex flex-col gap-1">
            <span className="font-semibold">School email</span>
            <input type="email" required className="tap max-w-md rounded-lg border-2 border-slate-300 px-2" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-3">
            <Button type="submit">Continue</Button>
            <Button type="button" variant="secondary" disabled title="Coming later">
              Sign in with Google (later)
            </Button>
          </div>
          {match === null && (
            <p role="alert" className="font-semibold text-red-800">
              ⚠ No directory record matches that email. Check it, or ask your school admin to add you.
            </p>
          )}
        </form>
      </Card>
    )
  }

  return (
    <Card title="Confirm your profile and claim your classes">
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault()
          await claimTeacher(teacher.id, displayName, picked)
          bump()
        }}
      >
        <p>
          Found: <strong>{match.teacher.firstName} {match.teacher.lastName}</strong> ({match.teacher.schoolEmail})
        </p>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Display name students will see</span>
          <input required className="tap max-w-xs rounded-lg border-2 border-slate-300 px-2" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </label>
        <fieldset>
          <legend className="font-semibold">Your classes from the directory</legend>
          {match.sections.length === 0 && <Empty>No sections are assigned to you yet.</Empty>}
          {match.sections.map((s) => (
            <label key={s.id} className="tap flex items-center gap-3">
              <input
                type="checkbox"
                className="h-6 w-6"
                checked={picked.includes(s.id)}
                onChange={(e) => setPicked((p) => (e.target.checked ? [...p, s.id] : p.filter((x) => x !== s.id)))}
              />
              {s.courseName} · Period {s.period} ({s.sectionId})
            </label>
          ))}
        </fieldset>
        <Button type="submit">Claim my classes</Button>
      </form>
    </Card>
  )
}

export function TeacherHome() {
  const teacher = useTeacher()
  const bump = useSession((s) => s.bump)
  const view = useLive(async () => {
    if (!teacher?.claimed) return null
    const sections = await data.sections.byTeacher(teacher.id)
    const students = await teacherStudents(teacher.id)
    const dups = (await data.duplicates.byTeacher(teacher.id)).filter((d) => d.status === 'open')
    const all = await data.students.list()
    return { sections, students, dups, all }
  }, [teacher?.id, teacher?.claimed])
  if (teacher === undefined) return <Loading />
  if (teacher === null) return <Empty>Pick a teacher in the prototype bar.</Empty>
  if (!teacher.claimed) return <ClaimFlow teacher={teacher} />
  if (!view) return <Loading />

  const pendingNicknames = view.students.filter((s) => s.pendingNickname)
  const name = (id: string) => {
    const s = view.all.find((x) => x.id === id)
    return s ? `${s.firstName} ${s.lastName} (${s.schoolEmail}, ID ${s.studentId})` : id
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">{teacher.displayName}’s classes</h1>
      {view.dups.length > 0 && (
        <Card title={<span>⚠ Possible duplicate students</span>}>
          <p className="mb-2 text-slate-700">These students on your own roster match school records. Nothing is merged until you choose.</p>
          <ul className="space-y-3">
            {view.dups.map((d) => (
              <li key={d.id} className="rounded-xl border border-amber-300 bg-amber-50 p-3">
                <p>
                  Your roster: <strong>{name(d.rosterStudentId)}</strong>
                </p>
                <p>
                  School record: <strong>{name(d.existingStudentId)}</strong> · matched by {d.matchedBy.replace('_', ' ')}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button
                    onClick={async () => {
                      await resolveDuplicate(d, 'merge', teacher.id)
                      bump()
                    }}
                  >
                    Merge into school record
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      await resolveDuplicate(d, 'keep', teacher.id)
                      bump()
                    }}
                  >
                    Keep separate
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {pendingNicknames.length > 0 && (
        <Card title="Nickname requests">
          <ul className="space-y-2">
            {pendingNicknames.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3">
                <span>
                  {s.firstName} {s.lastName} wants <strong>{s.pendingNickname}</strong> (now {s.nickname})
                </span>
                <Button
                  onClick={async () => {
                    await decideNickname(s.id, true)
                    bump()
                  }}
                >
                  Approve
                </Button>
                <Button
                  variant="secondary"
                  onClick={async () => {
                    await decideNickname(s.id, false)
                    bump()
                  }}
                >
                  Decline
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {view.sections.map((s) => (
          <Link key={s.id} to={`/teacher/section/${s.id}`} className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-blue-700">
            <h2 className="text-xl font-bold">{s.courseName}</h2>
            <p className="text-slate-700">
              {s.period ? `Period ${s.period} · ` : ''}
              {s.sectionId} · {view.students.filter((x) => x.sectionIds.includes(s.id)).length} students
            </p>
          </Link>
        ))}
      </div>
      <Link to="/teacher/roster" className="tap inline-flex items-center rounded-xl border-2 border-slate-300 bg-white px-4 font-semibold hover:bg-slate-50">
        + Upload my own roster (CSV)
      </Link>
    </div>
  )
}

const REASON_LABEL = { not_simplified: 'Not simplified', sign_error: 'Sign error', wrong_variable: 'Wrong variable', wrong_form: 'Wrong form' }

export function SectionPage() {
  const { sectionId = '' } = useParams()
  const teacher = useTeacher()
  const bump = useSession((s) => s.bump)
  const [codes, setCodes] = useState<Record<string, string>>({})
  const view = useLive(async () => {
    const section = await data.sections.get(sectionId)
    if (!section || !teacher || section.teacherId !== teacher.id) return null
    const students = await data.students.bySection(sectionId)
    const ids = students.map((s) => s.id)
    const [progress, attempts, assignments] = await Promise.all([data.progress.forStudents(ids), data.attempts.forStudents(ids), data.assignments.bySections([sectionId])])
    return { section, students, progress, attempts, assignments }
  }, [sectionId, teacher?.id])
  if (view === undefined || teacher === undefined) return <Loading />
  if (!view || !teacher) return <Empty>You don’t have access to this section.</Empty>

  const t = now()
  const breakdown = errorBreakdown(view.attempts)

  return (
    <div className="space-y-5">
      <nav className="text-sm">
        <Link to="/teacher" className="text-blue-800 underline">
          My classes
        </Link>
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-extrabold">
          {view.section.courseName} {view.section.period && `· Period ${view.section.period}`}
        </h1>
        <label className="flex items-center gap-2">
          <span className="font-semibold">Class ranking default</span>
          <select
            className="tap rounded-lg border-2 border-slate-300 bg-white px-2"
            value={view.section.defaultRankingScope}
            onChange={async (e) => {
              await setSectionRankingDefault(view.section.id, e.target.value as RankingScope)
              bump()
            }}
          >
            <option value="individual">Individual</option>
            <option value="class">Class</option>
            <option value="school">School</option>
            <option value="global">Global</option>
          </select>
        </label>
      </div>

      <Card title="Roster">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="text-sm text-slate-700">
              <tr>
                <th scope="col" className="p-2">
                  Student
                </th>
                <th scope="col" className="p-2">
                  Nickname
                </th>
                <th scope="col" className="p-2">
                  Highest stage
                </th>
                <th scope="col" className="p-2">
                  XP this week
                </th>
                <th scope="col" className="p-2">
                  Accuracy
                </th>
                <th scope="col" className="p-2">
                  Parent link
                </th>
              </tr>
            </thead>
            <tbody>
              {view.students.map((s) => {
                const ps = view.progress.filter((p) => p.studentId === s.id)
                const best = ps.reduce<MasteryStage>((b, p) => (stageRank(p.stage) > stageRank(b) ? p.stage : b), 'not_started')
                const atts = view.attempts.filter((a) => a.studentId === s.id)
                const acc = accuracy(atts)
                return (
                  <tr key={s.id} className="border-t">
                    <td className="p-2">
                      <Link
                        to={`/teacher/student/${s.id}`}
                        className="font-semibold text-blue-800 underline"
                        onClick={() => audit(teacher.id, 'teacher', 'view_student', 'student', s.id)}
                      >
                        {s.firstName} {s.lastName}
                      </Link>
                    </td>
                    <td className="p-2">{s.nickname}</td>
                    <td className="p-2">
                      <StageBadge stage={best} />
                    </td>
                    <td className="p-2">{weeklyXp(atts, t)}</td>
                    <td className="p-2">{acc === null ? '–' : `${Math.round(acc * 100)}%`}</td>
                    <td className="p-2">
                      {codes[s.id] ? (
                        <span role="status" className="font-mono font-bold tracking-widest">
                          {codes[s.id]}
                        </span>
                      ) : (
                        <Button
                          variant="ghost"
                          onClick={async () => {
                            const code = await createInvite(s.id, teacher.id)
                            setCodes((c) => ({ ...c, [s.id]: code }))
                          }}
                        >
                          Invite code
                        </Button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Skill-level error breakdown">
        {breakdown.length === 0 ? (
          <Empty>No practice yet.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-slate-700">
                <tr>
                  <th scope="col" className="p-2">
                    Skill
                  </th>
                  <th scope="col" className="p-2">
                    Answers
                  </th>
                  <th scope="col" className="p-2">
                    Correct first try
                  </th>
                  <th scope="col" className="p-2">
                    Fixed on retry
                  </th>
                  <th scope="col" className="p-2">
                    Missed retry
                  </th>
                  <th scope="col" className="p-2">
                    Incorrect
                  </th>
                  <th scope="col" className="p-2">
                    Top “almost” pattern
                  </th>
                  <th scope="col" className="p-2">
                    Top misconception
                  </th>
                </tr>
              </thead>
              <tbody>
                {breakdown.map((b) => {
                  const top = (Object.entries(b.reasons) as [keyof typeof REASON_LABEL, number][]).sort((x, y) => y[1] - x[1])[0]
                  const pct = (n: number) => `${n} (${Math.round((n / b.total) * 100)}%)`
                  return (
                    <tr key={b.skillId} className="border-t">
                      <th scope="row" className="p-2 font-semibold">
                        {skillById(b.skillId)?.name}
                      </th>
                      <td className="p-2">{b.total}</td>
                      <td className="p-2">{pct(b.correct)}</td>
                      <td className="p-2">{pct(b.almostRetryCorrect)}</td>
                      <td className="p-2">{pct(b.almostRetryIncorrect)}</td>
                      <td className="p-2">{pct(b.incorrect)}</td>
                      <td className="p-2">{top && top[1] > 0 ? `${REASON_LABEL[top[0]]} (${top[1]})` : '–'}</td>
                      <td className="p-2">{topMisconception(b.misconceptions)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Assignments">
        <ul className="mb-4 space-y-2">
          {view.assignments
            .sort((a, b) => a.dueAt - b.dueAt)
            .map((a) => {
              const done = view.students.filter((s) => assignmentProgress(a, view.attempts.filter((x) => x.studentId === s.id)).done).length
              const d = daysUntil(a.dueAt, t)
              return (
                <li key={a.id} className="flex flex-wrap justify-between gap-2 rounded-xl border border-slate-200 p-3">
                  <span>
                    <strong>{a.title}</strong> · {a.skillIds.map((k) => skillById(k)?.name).join(', ')} · {a.targetCorrect} correct each
                  </span>
                  <span className="text-slate-700">
                    {d < 0 ? 'Was due' : 'Due'} {formatDate(a.dueAt)} · {done}/{view.students.length} complete
                  </span>
                </li>
              )
            })}
        </ul>
        <AssignmentForm sectionId={view.section.id} teacherId={teacher.id} />
      </Card>
    </div>
  )
}

function AssignmentForm({ sectionId, teacherId }: { sectionId: string; teacherId: string }) {
  const bump = useSession((s) => s.bump)
  const [title, setTitle] = useState('')
  const [skills, setSkills] = useState<string[]>([])
  const [due, setDue] = useState(() => new Date(now() + 7 * 86400000).toISOString().slice(0, 10))
  const [target, setTarget] = useState(5)
  const [msg, setMsg] = useState<string | null>(null)
  return (
    <form
      className="space-y-3 rounded-xl bg-slate-50 p-4"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!skills.length) {
          setMsg('Choose at least one skill.')
          return
        }
        await createAssignment({
          sectionId,
          subject: 'math',
          title: title.trim() || skills.map((k) => skillById(k)?.name).join(' & '),
          skillIds: skills,
          dueAt: new Date(`${due}T23:59:00`).getTime(),
          createdBy: teacherId,
          targetCorrect: target,
        })
        setTitle('')
        setSkills([])
        setMsg('Assignment created.')
        bump()
      }}
    >
      <h3 className="font-bold">New assignment</h3>
      <label className="flex flex-col gap-1">
        <span>Title (optional)</span>
        <input className="tap max-w-md rounded-lg border-2 border-slate-300 px-2" value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <fieldset>
        <legend>Skills</legend>
        <div className="grid gap-1 sm:grid-cols-2">
          {SKILLS.map((k) => (
            <label key={k.id} className="tap flex items-center gap-2">
              <input type="checkbox" className="h-5 w-5" checked={skills.includes(k.id)} onChange={(e) => setSkills((s) => (e.target.checked ? [...s, k.id] : s.filter((x) => x !== k.id)))} />
              {k.name}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap gap-4">
        <label className="flex flex-col gap-1">
          <span>Due date</span>
          <input type="date" className="tap rounded-lg border-2 border-slate-300 px-2" value={due} onChange={(e) => setDue(e.target.value)} required />
        </label>
        <label className="flex flex-col gap-1">
          <span>Correct answers needed per skill</span>
          <input type="number" min={1} max={20} className="tap w-24 rounded-lg border-2 border-slate-300 px-2" value={target} onChange={(e) => setTarget(Number(e.target.value))} />
        </label>
      </div>
      <Button type="submit">Assign</Button>
      <p role="status" className="text-sm">
        {msg}
      </p>
    </form>
  )
}

export function TeacherStudentPage() {
  const { studentId = '' } = useParams()
  const teacher = useTeacher()
  const view = useLive(async () => {
    if (!teacher) return null
    const allowed = (await teacherStudents(teacher.id)).some((s) => s.id === studentId)
    if (!allowed) return null
    const [student, progress, attempts] = await Promise.all([data.students.get(studentId), data.progress.forStudent(studentId), data.attempts.forStudent(studentId)])
    return student ? { student, progress, attempts } : null
  }, [studentId, teacher?.id])
  if (view === undefined) return <Loading />
  if (!view) return <Empty>You don’t have access to this student.</Empty>
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">
        {view.student.firstName} {view.student.lastName} <span className="text-lg font-normal text-slate-700">({view.student.nickname})</span>
      </h1>
      <StudentProgressTable progress={view.progress} attempts={view.attempts} />
    </div>
  )
}

export function StudentProgressTable({ progress, attempts }: { progress: { skillId: string; stage: MasteryStage; xp: number }[]; attempts: { skillId: string; at: number }[] }) {
  return (
    <Card title="Skills">
      <table className="w-full text-left">
        <thead className="text-sm text-slate-700">
          <tr>
            <th scope="col" className="p-2">
              Skill
            </th>
            <th scope="col" className="p-2">
              Stage
            </th>
            <th scope="col" className="p-2">
              XP
            </th>
            <th scope="col" className="p-2">
              Last practiced
            </th>
          </tr>
        </thead>
        <tbody>
          {SKILLS.map((k) => {
            const p = progress.find((x) => x.skillId === k.id)
            const last = attempts.filter((a) => a.skillId === k.id).reduce((m, a) => Math.max(m, a.at), 0)
            return (
              <tr key={k.id} className="border-t">
                <th scope="row" className="p-2 font-medium">
                  {k.name}
                </th>
                <td className="p-2">
                  <StageBadge stage={p?.stage ?? 'not_started'} />
                </td>
                <td className="p-2">{p?.xp ?? 0}</td>
                <td className="p-2">{last ? formatDate(last) : '–'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="mt-2 text-sm text-slate-700">Stages: {Object.values(STAGE_LABEL).join(' → ')}</p>
    </Card>
  )
}

export function RosterUploadPage() {
  const teacher = useTeacher()
  const navigate = useNavigate()
  const bump = useSession((s) => s.bump)
  const [course, setCourse] = useState('My Math Group')
  const [msg, setMsg] = useState<string | null>(null)
  if (teacher === undefined) return <Loading />
  if (!teacher) return <Empty>Pick a teacher.</Empty>
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Upload your own roster</h1>
      <p className="text-slate-700">
        For independent use. If a student matches a school record (same school email or student ID), you’ll be asked whether to merge. Nothing is merged automatically.
      </p>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Group name</span>
        <input className="tap max-w-sm rounded-lg border-2 border-slate-300 px-2" value={course} onChange={(e) => setCourse(e.target.value)} />
      </label>
      {msg && (
        <p role="status" className="rounded-xl bg-emerald-50 p-3 font-semibold">
          {msg}
        </p>
      )}
      <Card>
        <CsvImporter
          kind="students"
          sampleHref={`${import.meta.env.BASE_URL}samples/roster.csv`}
          importLabel="Create group"
          onImport={async (rows) => {
            const r = await importTeacherRoster(teacher.id, rows, course.trim() || 'My Math Group')
            bump()
            setMsg(`Created ${r.created} student(s).${r.flagged ? ` ${r.flagged} possible duplicate(s) to review on your classes page.` : ''}`)
            if (r.flagged) setTimeout(() => navigate('/teacher'), 1200)
          }}
        />
      </Card>
    </div>
  )
}
