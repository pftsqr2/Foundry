import { useEffect } from 'react'
import { STAGE_LABEL } from '../config/learning'
import type { MasteryStage } from '../domain/types'
import { Button } from './ui'

export type CelebrationEvent = { kind: 'level'; level: number } | { kind: 'stage'; stage: MasteryStage; skillName: string }

/** Small celebration. Animation is disabled by prefers-reduced-motion (see index.css). */
export function Celebration({ event, onClose }: { event: CelebrationEvent | null; onClose(): void }) {
  useEffect(() => {
    if (!event) return
    const t = setTimeout(onClose, 4000)
    return () => clearTimeout(t)
  }, [event, onClose])
  if (!event) return null
  const text =
    event.kind === 'level' ? `Level up! You reached level ${event.level}.` : `New stage: ${STAGE_LABEL[event.stage]} in ${event.skillName}!`
  return (
    <div role="status" aria-live="polite" className="fixed inset-x-0 top-20 z-40 flex justify-center px-4">
      <div className="animate-pop flex items-center gap-3 rounded-2xl border-2 border-amber-400 bg-amber-50 px-5 py-3 shadow-lg">
        <span aria-hidden="true" className="text-3xl">
          {event.kind === 'level' ? '🎉' : '⭐'}
        </span>
        <span className="text-lg font-bold text-amber-950">{text}</span>
        <Button variant="ghost" onClick={onClose} aria-label="Dismiss">
          ✕
        </Button>
      </div>
    </div>
  )
}
