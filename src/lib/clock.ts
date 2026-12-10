import { DAY_MS } from '../config/learning'

/**
 * App clock. The prototype bar can advance it (dev-only) to test the
 * 30-day Locked Mastery retention check without waiting.
 */
let offsetDays = 0

export function setClockOffsetDays(days: number) {
  offsetDays = days
}

export function clockOffsetDays(): number {
  return offsetDays
}

export function now(): number {
  return Date.now() + offsetDays * DAY_MS
}

export function startOfWeek(t: number): number {
  return t - 7 * DAY_MS
}
