import { useNavigate } from 'react-router-dom'
import { data } from '../data'
import type { Role } from '../domain/types'
import { now } from '../lib/clock'
import { resetDemoData } from '../services/demo'
import { useSession } from '../state/session'
import { useLive } from '../state/useLive'
import { formatDate } from '../lib/format'

const ROLES: { role: Role; label: string }[] = [
  { role: 'student', label: 'Student' },
  { role: 'teacher', label: 'Teacher' },
  { role: 'admin', label: 'Admin' },
  { role: 'parent', label: 'Parent' },
]

/** Prototype-only bar: switch role/user (simulated sign-in), advance the clock, reset data. */
export function RoleBar() {
  const { role, userIds, setRole, setUser, clockOffsetDays, advanceClock, resetClock } = useSession()
  const navigate = useNavigate()
  const users = useLive(async () => {
    switch (role) {
      case 'student':
        return (await data.students.list())
          .sort((a, b) => (a.schoolId ?? '').localeCompare(b.schoolId ?? '') || a.firstName.localeCompare(b.firstName))
          .map((s) => ({ id: s.id, label: `${s.firstName} ${s.lastName}${s.schoolId === 'school-lakeview' ? ' (Lakeview)' : s.schoolId === null ? ' (club only)' : ''}` }))
      case 'teacher':
        return (await data.teachers.list()).map((t) => ({ id: t.id, label: `${t.displayName ?? `${t.firstName} ${t.lastName}`}${t.claimed ? '' : ' (not claimed yet)'}${t.schoolId ? '' : ' (independent)'}` }))
      case 'admin':
        return (await data.admins.list()).map((a) => ({ id: a.id, label: a.displayName }))
      case 'parent':
        return (await data.parents.list()).map((p) => ({ id: p.id, label: p.displayName }))
    }
  }, [role])

  const onReset = () => {
    void resetDemoData()
  }

  return (
    <div className="border-b-2 border-dashed border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-950" role="region" aria-label="Prototype controls">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2">
        <span className="font-bold uppercase tracking-wide">Prototype</span>
        <div role="group" aria-label="Role" className="flex overflow-hidden rounded-lg border border-amber-600">
          {ROLES.map((r) => (
            <button
              key={r.role}
              type="button"
              aria-pressed={role === r.role}
              onClick={() => {
                setRole(r.role)
                navigate(`/${r.role}`)
              }}
              className={`tap px-3 font-semibold ${role === r.role ? 'bg-amber-600 text-white' : 'bg-white hover:bg-amber-100'}`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2">
          <span>Signed in as</span>
          <select
            className="tap max-w-56 rounded-lg border border-amber-600 bg-white px-2"
            value={userIds[role] ?? ''}
            onChange={(e) => {
              setUser(role, e.target.value)
              navigate(`/${role}`)
            }}
          >
            {(users ?? []).map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1" role="group" aria-label="Dev clock">
          <span>
            Clock: <strong>{formatDate(now())}</strong>
            {clockOffsetDays ? ` (+${clockOffsetDays}d)` : ''}
          </span>
          <button type="button" className="tap rounded-lg border border-amber-600 bg-white px-2 hover:bg-amber-100" onClick={() => advanceClock(1)}>
            +1 day
          </button>
          <button type="button" className="tap rounded-lg border border-amber-600 bg-white px-2 hover:bg-amber-100" onClick={() => advanceClock(30)}>
            +30 days
          </button>
          {clockOffsetDays !== 0 && (
            <button type="button" className="tap rounded-lg px-2 underline" onClick={resetClock}>
              reset clock
            </button>
          )}
        </div>
        <button type="button" onClick={onReset} className="tap ml-auto rounded-lg bg-red-700 px-3 font-semibold text-white hover:bg-red-800">
          Reset demo data
        </button>
      </div>
    </div>
  )
}
