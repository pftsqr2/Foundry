import type { ComponentPropsWithRef, ReactNode } from 'react'
import { STAGE_LABEL } from '../config/learning'
import type { MasteryStage } from '../domain/types'
import type { LevelInfo } from '../engine/mastery'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-blue-700 text-white hover:bg-blue-800 disabled:bg-slate-400',
  secondary: 'bg-white text-slate-900 border-2 border-slate-300 hover:bg-slate-100 disabled:text-slate-400',
  ghost: 'text-blue-800 hover:bg-blue-50',
  danger: 'bg-red-700 text-white hover:bg-red-800',
}

export function Button({ variant = 'primary', className = '', ...rest }: ComponentPropsWithRef<'button'> & { variant?: Variant }) {
  return <button {...rest} className={`tap inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 font-semibold ${VARIANTS[variant]} ${className}`} />
}

export function Card({ children, className = '', title, action }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="text-lg font-bold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

/** Stage badges always pair an icon and text with color (color is never the only signal). */
const STAGE_STYLE: Record<MasteryStage, { icon: string; cls: string }> = {
  not_started: { icon: '○', cls: 'bg-slate-100 text-slate-700 border-slate-300' },
  attempted: { icon: '◔', cls: 'bg-amber-50 text-amber-900 border-amber-300' },
  familiar: { icon: '◑', cls: 'bg-sky-50 text-sky-900 border-sky-300' },
  proficient: { icon: '◕', cls: 'bg-indigo-50 text-indigo-900 border-indigo-300' },
  mastered: { icon: '★', cls: 'bg-emerald-50 text-emerald-900 border-emerald-400' },
  locked: { icon: '🔒', cls: 'bg-violet-100 text-violet-900 border-violet-500 ring-2 ring-violet-300' },
}

export function StageBadge({ stage }: { stage: MasteryStage }) {
  const s = STAGE_STYLE[stage]
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-sm font-semibold ${s.cls}`}>
      <span aria-hidden="true">{s.icon}</span>
      {STAGE_LABEL[stage]}
    </span>
  )
}

export function ProgressBar({ value, label, className = '' }: { value: number; label: string; className?: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100
  return (
    <div className={className}>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className="h-3 w-full overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-blue-700 transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export function XpBar({ totalXp, level }: { totalXp: number; level: LevelInfo }) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <span className="text-2xl font-extrabold">Level {level.level}</span>
        <span className="text-sm text-slate-700">
          {totalXp - level.levelStartXp} / {level.nextLevelXp - level.levelStartXp} XP to level {level.level + 1}
        </span>
      </div>
      <ProgressBar value={level.progress} label={`Progress to level ${level.level + 1}`} />
      <p className="mt-1 text-sm text-slate-700">{totalXp} XP total</p>
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-slate-50 p-4 text-slate-700">{children}</p>
}

export function Loading() {
  return (
    <p role="status" className="p-6 text-slate-700">
      Loading…
    </p>
  )
}

