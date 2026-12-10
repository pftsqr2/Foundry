import type { MasteryStage, Tier } from '../domain/types'

/** Single place to tune XP, levels and mastery thresholds. */
export const XP_BY_TIER: Record<Tier, number> = {
  basic: 10,
  standard: 20,
  advanced: 40,
  conceptual: 40,
}

/** Share of full XP for an answer that was correct on the "almost there" retry. */
export const ALMOST_RETRY_XP_SHARE = 0.5
/** Mini-games and challenges award a share of normal XP (they are fast and repeatable). */
export const GAME_XP_SHARE = 0.5
/** Diagnostic answers place students but award no XP (it is an assessment, not practice). */
export const DIAGNOSTIC_AWARDS_XP = false

export const DAY_MS = 24 * 60 * 60 * 1000

/** Level n starts at LEVEL_STEP * n * (n - 1) / 2 total XP: 0, 100, 300, 600, 1000... */
export const LEVEL_STEP = 100

export const STAGE_ORDER: MasteryStage[] = ['not_started', 'attempted', 'familiar', 'proficient', 'mastered', 'locked']

export const STAGE_LABEL: Record<MasteryStage, string> = {
  not_started: 'Not started',
  attempted: 'Attempted',
  familiar: 'Familiar',
  proficient: 'Proficient',
  mastered: 'Mastered',
  locked: 'Locked Mastery',
}

/**
 * Stage rules: skill XP plus evidence at the right tier.
 * "Recent" means within the student's last RECENT_WINDOW attempts on the skill.
 */
export const MASTERY_RULES = {
  RECENT_WINDOW: 12,
  familiar: { minXp: 40, minCorrect: 2 },
  proficient: { minXp: 120, recentCorrectAtStandardOrAbove: 3 },
  mastered: { minXp: 300, correctAdvanced: 2, correctConceptual: 1, correctExplain: 1 },
}

export const RETENTION = {
  /** Days after reaching Mastered before the retention check unlocks. */
  delayDays: 30,
  questionCount: 3,
  /** All questions must be correct to lock. */
  requiredCorrect: 3,
  /** After a miss the check can be retried after this many days. */
  retryAfterDays: 7,
}

export const PRACTICE_SESSION_LENGTH = 5

/**
 * Serve every tier one step easier (Jay: many students lost math in elementary
 * school). 1 = shifted (foundation items as "basic"); 0 = the original tiers.
 * Mastered and Locked sets still include the original advanced items as stretch work.
 */
export const DIFFICULTY_SHIFT: 0 | 1 = 1

/** Student-chosen session sizes. Minutes are estimates shown to the student, not timers. */
export const SESSION_OPTIONS = [
  { id: 'warmup', label: 'Quick Warm-up', minutes: 3, count: 3 },
  { id: 'focus', label: 'Focus Set', minutes: 5, count: 5 },
  { id: 'push', label: 'Mastery Push', minutes: 10, count: 10 },
] as const
export type SessionOptionId = (typeof SESSION_OPTIONS)[number]['id']

/** Bonus for a first-try correct answer with no hints. Hints never reduce base XP. */
export const SOLO_BONUS_XP = 5
/** Bonus for each correct recovery warm-up item. */
export const RECOVERY_BONUS_XP = 5
/** Misses in a row (incorrect or missed retry) before a warm-up is offered. */
export const RECOVERY_AFTER_MISSES = 2
/** Weekly participation goal: days with any practice (Mon–Sun). Preferred over daily streaks. */
export const WEEKLY_GOAL_DAYS = 3
/** Bug Bank review set size. */
export const BUG_REVIEW_COUNT = 5

export const INVITE_CODE = {
  length: 6,
  validDays: 7,
}
