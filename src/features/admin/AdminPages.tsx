import { useState } from 'react'
import { CsvImporter } from '../../components/CsvImporter'
import { Button, Card, Empty, Loading } from '../../components/ui'
import { STAGE_LABEL, STAGE_ORDER } from '../../config/learning'
import { SKILLS } from '../../content/curriculum'
import { data } from '../../data'
import type { MasteryStage, RankingScope } from '../../domain/types'
import type { RosterKind } from '../../engine/csv'
import { now } from '../../lib/clock'
import { formatDate } from '../../lib/format'
import { audit, createInvite, importDirectory, stageDistribution, updateSchoolSettings, weeklyXp, type ImportSummary } from '../../services/school'
import { useSession } from '../../state/session'
import { useLive } from '../../state/useLive'

function useAdmin() {
  const adminId = useSession((s) => s.userIds.admin) ?? ''
  return useLive(async () => {
    const admin = await data.admins.get(adminId)
    if (!admin) return null
    const school = await data.schools.get(admin.schoolId)
    return school ? { admin, school } : null
  }, [adminId])
}

const STAGE_COLORS: Record<MasteryStage, string> = {
  not_started: 'bg-slate-200',
  attempted: 'bg-amber-300',
  familiar: 'bg-sky-400',
  proficient: 'bg-indigo-500',
  mastered: 'bg-emerald-600',
  locked: 'bg-violet-700',
}

export function AdminAnalytics() {
  const ctx = useAdmin()
  const view = useLive(async () => {
    if (!ctx) return null
    const students = await data.students.bySchool(ctx.school.id)
    const ids = students.map((s) => s.id)
    const [progress, attempts, sections, teachers] = await Promise.all([
      data.progress.forStudents(ids),
      data.attempts.forStudents(ids),
      data.sections.bySchool(ctx.school.id),
      data.teachers.bySchool(ctx.school.id),
    ])
    return { students, progress, attempts, sections, teachers }
  }, [ctx?.school.id])
  if (ctx === undefined || view === undefined) return <Loading />
  if (!ctx || !view) return <Empty>No school found for this admin.</Empty>

  const dist = stageDistribution(view.progress, view.students.length)
  const activeThisWeek = new Set(view.attempts.filter((a) => a.at > now() - 7 * 86400000).map((a) => a.studentId)).size
  const masteredPlus = view.progress.filter((p) => p.stage === 'mastered' || p.stage === 'locked').length

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">{ctx.school.name}</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Students', view.students.length],
          ['Active this week', activeThisWeek],
          ['XP earned this week', weeklyXp(view.attempts)],
          ['Skills mastered (all students)', masteredPlus],
        ].map(([label, value]) => (
          <Card key={label as string}>
            <p className="text-sm text-slate-700">{label}</p>
            <p className="text-3xl font-extrabold">{value}</p>
          </Card>
        ))}
      </div>

      <Card title="School-wide mastery by skill">
        <ul className="mb-3 flex flex-wrap gap-3 text-sm" aria-label="Legend">
          {STAGE_ORDER.map((st) => (
            <li key={st} className="flex items-center gap-1">
              <span aria-hidden="true" className={`inline-block h-3 w-3 rounded ${STAGE_COLORS[st]}`} />
              {STAGE_LABEL[st]}
            </li>
          ))}
        </ul>
        <div className="space-y-2">
          {SKILLS.map((k) => {
            const row = dist[k.id]
            const total = view.students.length || 1
            const summary = STAGE_ORDER.map((st) => `${STAGE_LABEL[st]} ${row[st]}`).join(', ')
            return (
              <div key={k.id} className="grid items-center gap-2 sm:grid-cols-[14rem_1fr]">
                <span className="font-semibold">{k.name}</span>
                <div className="flex h-6 overflow-hidden rounded-md" role="img" aria-label={`${k.name}: ${summary}`} title={summary}>
                  {STAGE_ORDER.map((st) =>
                    row[st] ? <div key={st} className={STAGE_COLORS[st]} style={{ width: `${(row[st] / total) * 100}%` }} /> : null,
                  )}
                </div>
              </div>
            )
          })}
        </div>
        <details className="mt-3">
          <summary className="tap cursor-pointer py-2 font-semibold text-blue-800">Show as a table</summary>
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th scope="col" className="p-1">
                  Skill
                </th>
                {STAGE_ORDER.map((st) => (
                  <th key={st} scope="col" className="p-1">
                    {STAGE_LABEL[st]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SKILLS.map((k) => (
                <tr key={k.id} className="border-t">
                  <th scope="row" className="p-1 font-medium">
                    {k.name}
                  </th>
                  {STAGE_ORDER.map((st) => (
                    <td key={st} className="p-1">
                      {dist[k.id][st]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </Card>

      <Card title="Sections">
        <table className="w-full text-left">
          <thead>
            <tr className="text-sm text-slate-700">
              <th scope="col" className="p-2">
                Section
              </th>
              <th scope="col" className="p-2">
                Teacher
              </th>
              <th scope="col" className="p-2">
                Students
              </th>
              <th scope="col" className="p-2">
                Avg. skills Proficient+
              </th>
            </tr>
          </thead>
          <tbody>
            {view.sections.map((sec) => {
              const roster = view.students.filter((s) => s.sectionIds.includes(sec.id))
              const t = view.teachers.find((x) => x.directoryId === sec.directoryTeacherId)
              const prof = view.progress.filter((p) => roster.some((s) => s.id === p.studentId) && ['proficient', 'mastered', 'locked'].includes(p.stage)).length
              return (
                <tr key={sec.id} className="border-t">
                  <td className="p-2">
                    {sec.courseName} · P{sec.period} <span className="text-sm text-slate-600">({sec.sectionId}, {sec.subject})</span>
                  </td>
                  <td className="p-2">
                    {t ? `${t.firstName} ${t.lastName}` : sec.directoryTeacherId}
                    {t && !t.claimed && <span className="ml-1 text-sm text-amber-800">(not claimed)</span>}
                  </td>
                  <td className="p-2">{roster.length}</td>
                  <td className="p-2">{roster.length ? (prof / roster.length).toFixed(1) : '–'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Card>
    </div>
  )
}

export function AdminImport() {
  const ctx = useAdmin()
  const bump = useSession((s) => s.bump)
  const [kind, setKind] = useState<RosterKind>('teachers')
  const [summary, setSummary] = useState<ImportSummary | null>(null)
  if (ctx === undefined) return <Loading />
  if (!ctx) return <Empty>No school.</Empty>
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Import directory (CSV)</h1>
      <p className="text-slate-700">Import in this order: teachers, then sections, then students. Columns the app doesn’t need (addresses, phone numbers) are dropped and never stored.</p>
      <div role="tablist" aria-label="File type" className="flex gap-2">
        {(['teachers', 'sections', 'students'] as RosterKind[]).map((k, i) => (
          <button
            key={k}
            role="tab"
            aria-selected={kind === k}
            onClick={() => {
              setKind(k)
              setSummary(null)
            }}
            className={`tap rounded-xl px-4 font-semibold capitalize ${kind === k ? 'bg-blue-700 text-white' : 'border-2 border-slate-300 bg-white'}`}
          >
            {i + 1}. {k}
          </button>
        ))}
      </div>
      {summary && (
        <div role="status" className="rounded-xl border-l-4 border-emerald-600 bg-emerald-50 p-3">
          <p className="font-semibold">
            ✓ Imported: {summary.created} created, {summary.updated} updated.
          </p>
          {summary.skipped.length > 0 && (
            <ul className="mt-1 list-disc pl-6 text-sm">
              {summary.skipped.map((s) => (
                <li key={s.key}>
                  {s.key}: {s.reason}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <Card>
        <CsvImporter
          key={kind}
          kind={kind}
          onImport={async (rows) => {
            const res = await importDirectory(kind, rows, ctx.school.id)
            await audit(ctx.admin.id, 'admin', 'import_csv', 'school', ctx.school.id)
            setSummary(res)
            bump()
          }}
        />
      </Card>
    </div>
  )
}

export function AdminSettings() {
  const ctx = useAdmin()
  const bump = useSession((s) => s.bump)
  if (ctx === undefined) return <Loading />
  if (!ctx) return <Empty>No school.</Empty>
  const st = ctx.school.settings
  const save = async (patch: Parameters<typeof updateSchoolSettings>[1]) => {
    await updateSchoolSettings(ctx.school.id, patch)
    bump()
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">School settings</h1>
      <Card title="Rankings">
        <div className="space-y-4">
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Default ranking display for students</span>
            <select className="tap max-w-xs rounded-lg border-2 border-slate-300 bg-white px-2" value={st.defaultRankingScope} onChange={(e) => save({ defaultRankingScope: e.target.value as RankingScope })}>
              <option value="individual">Individual (personal progress)</option>
              <option value="class">Class</option>
              <option value="school">School</option>
              {st.allowGlobalRankings && <option value="global">Global</option>}
            </select>
            <span className="text-sm text-slate-700">Teachers can set a different default for their classes.</span>
          </label>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              className="h-6 w-6"
              checked={st.allowGlobalRankings}
              onChange={(e) => save({ allowGlobalRankings: e.target.checked, ...(e.target.checked || st.defaultRankingScope !== 'global' ? {} : { defaultRankingScope: 'school' }) })}
            />
            <span>
              <span className="font-semibold">Allow Global rankings</span>
              <span className="block text-sm text-slate-700">When off, students can’t see or appear in rankings beyond this school.</span>
            </span>
          </label>
        </div>
      </Card>
      <Card title="Account & features">
        <p>
          Plan: <strong>{ctx.school.accountTier.replace('_', ' ')}</strong> (all features unlocked in this prototype)
        </p>
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">
          {Object.entries(ctx.school.featureFlags).map(([k, v]) => (
            <li key={k}>
              {v ? '✓' : '✕'} {k}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

export function AdminPeople() {
  const ctx = useAdmin()
  const bump = useSession((s) => s.bump)
  const [query, setQuery] = useState('')
  const [codes, setCodes] = useState<Record<string, string>>({})
  const view = useLive(async () => {
    if (!ctx) return null
    const [teachers, students, sections, audits] = await Promise.all([
      data.teachers.bySchool(ctx.school.id),
      data.students.bySchool(ctx.school.id),
      data.sections.bySchool(ctx.school.id),
      data.audit.list(),
    ])
    return { teachers, students, sections, audits: audits.sort((a, b) => b.at - a.at).slice(0, 15) }
  }, [ctx?.school.id])
  if (ctx === undefined || view === undefined) return <Loading />
  if (!ctx || !view) return <Empty>No school.</Empty>
  const q = query.trim().toLowerCase()
  const students = view.students.filter((s) => !q || `${s.firstName} ${s.lastName} ${s.studentId}`.toLowerCase().includes(q)).slice(0, 30)
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">People</h1>
      <Card title="Teachers">
        <ul className="divide-y">
          {view.teachers.map((t) => (
            <li key={t.id} className="flex flex-wrap justify-between gap-2 py-2">
              <span>
                {t.firstName} {t.lastName} <span className="text-sm text-slate-700">({t.schoolEmail})</span>
              </span>
              <span className={t.claimed ? 'text-emerald-800' : 'text-amber-800'}>{t.claimed ? `✓ Claimed as ${t.displayName}` : '○ Not claimed yet'}</span>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Students & parent invite codes">
        <label className="mb-3 flex flex-col gap-1">
          <span className="font-semibold">Search students</span>
          <input className="tap max-w-sm rounded-lg border-2 border-slate-300 px-2" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <ul className="divide-y">
          {students.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                {s.firstName} {s.lastName} · grade {s.grade} · {s.sectionIds.map((id) => view.sections.find((x) => x.id === id)?.sectionId).join(', ')}
                {s.under13 && <span className="ml-2 rounded bg-amber-100 px-1 text-sm">under 13 · school consent</span>}
              </span>
              {codes[s.id] ? (
                <span role="status" className="font-mono text-lg font-bold tracking-widest">
                  {codes[s.id]}
                </span>
              ) : (
                <Button
                  variant="secondary"
                  onClick={async () => {
                    const code = await createInvite(s.id, ctx.admin.id)
                    setCodes((c) => ({ ...c, [s.id]: code }))
                    bump()
                  }}
                >
                  Parent invite code
                </Button>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-sm text-slate-700">Codes are single-use and expire after 7 days.</p>
      </Card>
      <Card title="Audit log (latest)">
        {view.audits.length === 0 ? (
          <Empty>No entries yet.</Empty>
        ) : (
          <ul className="text-sm">
            {view.audits.map((a) => (
              <li key={a.id}>
                {formatDate(a.at)} · {a.actorRole} {a.actorId} · {a.action} · {a.targetType} {a.targetId}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

