import { useState } from 'react'
import { MathText } from '../../components/MathText'
import { Button, Card, Empty, Loading } from '../../components/ui'
import { skillById } from '../../content/curriculum'
import { data } from '../../data'
import type { Explanation } from '../../domain/types'
import { formatDate } from '../../lib/format'
import { explanationsForTeacher, reviewExplanation } from '../../services/explanations'
import { useSession } from '../../state/session'
import { useLive } from '../../state/useLive'

function ExplanationItem({ e, name }: { e: Explanation; name: string }) {
  const bump = useSession((s) => s.bump)
  const [note, setNote] = useState(e.teacherNote ?? '')
  async function rate(r: 'clear' | 'needs_work') {
    await reviewExplanation(e.id, r, note)
    bump()
  }
  return (
    <li className="space-y-2 rounded-xl border border-slate-200 p-3">
      <p className="text-sm text-slate-600">
        {name} · {skillById(e.skillId)?.name} · {formatDate(e.at)}
      </p>
      <p className="text-slate-700">
        Question: <MathText text={e.prompt} />
      </p>
      <blockquote className="rounded-lg border-l-4 border-violet-400 bg-violet-50 p-2 text-lg">{e.text}</blockquote>
      {e.autoScore !== null && (
        <p className="text-sm text-slate-700">
          Auto-check: {Math.round(e.autoScore * 100)}% · {e.autoFeedback}
        </p>
      )}
      <label className="block">
        <span className="text-sm font-semibold">Note to student (optional)</span>
        <input className="tap mt-1 w-full rounded-lg border-2 border-slate-300 px-2" value={note} onChange={(ev) => setNote(ev.target.value)} />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant={e.teacherRating === 'clear' ? 'primary' : 'secondary'} onClick={() => rate('clear')} aria-pressed={e.teacherRating === 'clear'}>
          Clear and simple
        </Button>
        <Button variant={e.teacherRating === 'needs_work' ? 'primary' : 'secondary'} onClick={() => rate('needs_work')} aria-pressed={e.teacherRating === 'needs_work'}>
          Needs another try
        </Button>
        {e.status === 'reviewed' && <span className="text-sm text-emerald-800">✓ Reviewed</span>}
      </div>
    </li>
  )
}

/** "Explain it to a 5-year-old" answers sent by students. AI grading can plug in via registerExplanationGrader later. */
export function ExplanationsPage() {
  const teacherId = useSession((s) => s.userIds.teacher) ?? ''
  const view = useLive(async () => {
    const list = await explanationsForTeacher(teacherId)
    const names = new Map((await data.students.list()).map((s) => [s.id, `${s.firstName} ${s.lastName}`]))
    return { list, names }
  }, [teacherId])
  const [filter, setFilter] = useState<'new' | 'all'>('new')
  if (!view) return <Loading />
  const shown = filter === 'new' ? view.list.filter((e) => e.status === 'new') : view.list
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Student explanations</h1>
      <p className="text-lg text-slate-800">
        After an “Explain it simply” question, students can write the idea in their own words, as if to a 5-year-old. They are optional and never affect XP.
      </p>
      <div className="flex gap-2" role="group" aria-label="Filter">
        <Button variant={filter === 'new' ? 'primary' : 'secondary'} onClick={() => setFilter('new')} aria-pressed={filter === 'new'}>
          To review ({view.list.filter((e) => e.status === 'new').length})
        </Button>
        <Button variant={filter === 'all' ? 'primary' : 'secondary'} onClick={() => setFilter('all')} aria-pressed={filter === 'all'}>
          All ({view.list.length})
        </Button>
      </div>
      <Card>
        {shown.length === 0 ? (
          <Empty>Nothing to review right now.</Empty>
        ) : (
          <ul className="space-y-3">
            {shown.map((e) => (
              <ExplanationItem key={e.id} e={e} name={view.names.get(e.studentId) ?? 'Student'} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
