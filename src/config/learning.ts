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
  mastered: { minXp: 300, correctAdvanced: 2, correctConceptual: 1 },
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

export const INVITE_CODE = {
  length: 6,
  validDays: 7,
}
