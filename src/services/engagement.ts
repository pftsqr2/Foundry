import { DAY_MS, WEEKLY_GOAL_DAYS } from '../config/learning'
import type { Attempt } from '../domain/types'

/** Monday 00:00 (local time) of the week containing t. */
export function weekStart(t: number): number {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  const offset = (d.getDay() + 6) % 7
  return d.getTime() - offset * DAY_MS
}

export interface WeeklyGoal {
  /** Mon..Sun: practiced that day */
  days: boolean[]
  count: number
  goal: number
  met: boolean
  todayIndex: number
}

/** Weekly participation goal (days practiced this week). Missing a day never resets anything. */
export function weeklyGoal(attempts: Attempt[], t: number, goal = WEEKLY_GOAL_DAYS): WeeklyGoal {
  const start = weekStart(t)
  const days = Array.from({ length: 7 }, () => false)
  for (const a of attempts) {
    if (a.context === 'diagnostic' || a.at < start || a.at > t) continue
    const i = Math.floor((a.at - start) / DAY_MS)
    if (i >= 0 && i < 7) days[i] = true
  }
  const count = days.filter(Boolean).length
  return { days, count, goal, met: count >= goal, todayIndex: Math.min(6, Math.floor((t - start) / DAY_MS)) }
}
