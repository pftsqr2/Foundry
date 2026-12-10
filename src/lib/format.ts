export function formatDate(t: number): string {
  return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function daysUntil(t: number, from: number): number {
  return Math.ceil((t - from) / (24 * 60 * 60 * 1000))
}
