import type { LeaderboardEntry, RankingScope, SchoolSettings, Subject } from '../domain/types'

export interface RankCandidate {
  studentId: string
  nickname: string
  schoolId: string | null
  optedIn: boolean
  value: number
}

export interface Leaderboard {
  top: LeaderboardEntry[]
  /** The viewer's own row when they are outside the top list (never anyone else's). */
  viewer: LeaderboardEntry | null
  viewerHidden: boolean
  size: number
}

/**
 * Shared rankings show only the top entries plus the viewer's own position.
 * There is never a bottom list, students who opted out are left out, and
 * only nicknames are used.
 */
export function buildLeaderboard(candidates: RankCandidate[], viewerId: string, subject: Subject, topN = 5): Leaderboard {
  const visible = candidates.filter((c) => c.optedIn).sort((a, b) => b.value - a.value || a.nickname.localeCompare(b.nickname))
  const ranked: LeaderboardEntry[] = []
  visible.forEach((c, i) => {
    // ties share a rank
    const rank = i > 0 && c.value === visible[i - 1].value ? ranked[i - 1].rank : i + 1
    ranked.push({ subject, studentId: c.studentId, nickname: c.nickname, schoolId: c.schoolId, value: c.value, rank, isViewer: c.studentId === viewerId })
  })
  const top = ranked.slice(0, topN)
  const own = ranked.find((r) => r.isViewer) ?? null
  return {
    top,
    viewer: own && !top.some((t) => t.isViewer) ? own : null,
    viewerHidden: candidates.some((c) => c.studentId === viewerId && !c.optedIn),
    size: ranked.length,
  }
}

/** Scopes a student may switch among. */
export function allowedScopes(settings: SchoolSettings): RankingScope[] {
  return settings.allowGlobalRankings ? ['individual', 'class', 'school', 'global'] : ['individual', 'class', 'school']
}

/** The class default wins over the school default, if the school allows it. */
export function defaultScope(settings: SchoolSettings, classDefault: RankingScope | null): RankingScope {
  const allowed = allowedScopes(settings)
  if (classDefault && allowed.includes(classDefault)) return classDefault
  return allowed.includes(settings.defaultRankingScope) ? settings.defaultRankingScope : 'class'
}
