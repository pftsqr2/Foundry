import {
  ALMOST_RETRY_XP_SHARE,
  DAY_MS,
  DIAGNOSTIC_AWARDS_XP,
  GAME_XP_SHARE,
  LEVEL_STEP,
  MASTERY_RULES,
  RETENTION,
  STAGE_ORDER,
  XP_BY_TIER,
} from '../config/learning'
import type { Attempt, AttemptContext, MasteryStage, Outcome, SkillProgress, Subject, Tier } from '../domain/types'

export function stageRank(s: MasteryStage): number {
  return STAGE_ORDER.indexOf(s)
}

export function maxStage(...stages: (MasteryStage | null | undefined)[]): MasteryStage {
  return stages.reduce<MasteryStage>((best, s) => (s && stageRank(s) > stageRank(best) ? s : best), 'not_started')
}

export function isCorrectOutcome(o: Outcome): boolean {
  return o === 'correct' || o === 'almost_retry_correct'
}

/** XP for one answer. Never negative. */
export function xpFor(tier: Tier, outcome: Outcome, context: AttemptContext = 'practice'): number {
  if (context === 'diagnostic' && !DIAGNOSTIC_AWARDS_XP) return 0
  const base = XP_BY_TIER[tier]
  let xp: number = outcome === 'correct' ? base : outcome === 'almost_retry_correct' ? base * ALMOST_RETRY_XP_SHARE : 0
  if (context === 'game' || context === 'challenge') xp *= GAME_XP_SHARE
  return Math.round(xp)
}

export interface LevelInfo {
  level: number
  levelStartXp: number
  nextLevelXp: number
  /** 0..1 progress through the current level */
  progress: number
}

export function levelStart(level: number): number {
  return (LEVEL_STEP * level * (level - 1)) / 2
}

export function levelForXp(totalXp: number): LevelInfo {
  let level = 1
  while (levelStart(level + 1) <= totalXp) level++
  const start = levelStart(level)
  const next = levelStart(level + 1)
  return { level, levelStartXp: start, nextLevelXp: next, progress: (totalXp - start) / (next - start) }
}

export function newProgress(studentId: string, skillId: string, subject: Subject, now: number): SkillProgress {
  return {
    id: `${studentId}:${skillId}`,
    studentId,
    skillId,
    subject,
    xp: 0,
    stage: 'not_started',
    placedStage: null,
    masteredAt: null,
    lockedAt: null,
    retentionDueAt: null,
    retention: [],
    reviewRecommended: false,
    updatedAt: now,
  }
}

/**
 * Stage earned from evidence alone (XP + correct answers at the right tiers).
 * Locked Mastery is never earned here: only the retention check grants it.
 */
export function stageFromEvidence(xp: number, attempts: Attempt[]): MasteryStage {
  if (attempts.length === 0) return 'not_started'
  const sorted = [...attempts].sort((a, b) => a.at - b.at)
  const correct = sorted.filter((a) => isCorrectOutcome(a.outcome))
  const recent = sorted.slice(-MASTERY_RULES.RECENT_WINDOW)
  const recentStdPlus = recent.filter(
    (a) => isCorrectOutcome(a.outcome) && (a.tier === 'standard' || a.tier === 'advanced'),
  ).length
  const advanced = correct.filter((a) => a.tier === 'advanced').length
  const conceptual = correct.filter((a) => a.tier === 'conceptual').length
  const explain = correct.filter((a) => a.itemKind === 'explain').length
  const R = MASTERY_RULES

  const familiar = xp >= R.familiar.minXp && correct.length >= R.familiar.minCorrect
  const proficient = familiar && xp >= R.proficient.minXp && recentStdPlus >= R.proficient.recentCorrectAtStandardOrAbove
  const mastered =
    proficient &&
    xp >= R.mastered.minXp &&
    advanced >= R.mastered.correctAdvanced &&
    conceptual >= R.mastered.correctConceptual &&
    explain >= R.mastered.correctExplain

  if (mastered) return 'mastered'
  if (proficient) return 'proficient'
  if (familiar) return 'familiar'
  return 'attempted'
}

export interface ApplyResult {
  progress: SkillProgress
  previousStage: MasteryStage
  stageUp: boolean
}

/**
 * Records one attempt on a skill. `skillAttempts` must include the new attempt.
 * Stages never go down; the diagnostic placement acts as a floor.
 */
export function applyAttempt(progress: SkillProgress, attempt: Attempt, skillAttempts: Attempt[], now: number): ApplyResult {
  const previousStage = progress.stage
  const xp = progress.xp + attempt.xp
  const earned = stageFromEvidence(xp, skillAttempts)
  const stage = maxStage(previousStage, progress.placedStage, earned)
  const next: SkillProgress = { ...progress, xp, stage, updatedAt: now }
  if (stage === 'mastered' && progress.masteredAt === null) {
    next.masteredAt = now
    next.retentionDueAt = now + RETENTION.delayDays * DAY_MS
  }
  return { progress: next, previousStage, stageUp: stageRank(stage) > stageRank(previousStage) }
}

export interface DiagnosticSkillResult {
  basicCorrect: boolean
  standardCorrect: boolean
  advancedCorrect: boolean
}

/**
 * Diagnostic placement (skip-ahead). Placement can reach Proficient at most:
 * Mastered always needs conceptual evidence and practice volume.
 */
export function diagnosticPlacement(r: DiagnosticSkillResult): MasteryStage {
  if (r.standardCorrect && r.advancedCorrect) return 'proficient'
  if (r.standardCorrect || (r.basicCorrect && r.advancedCorrect)) return 'familiar'
  return 'attempted'
}

export function applyPlacement(progress: SkillProgress, placed: MasteryStage, now: number): SkillProgress {
  const placedStage = maxStage(progress.placedStage, placed)
  return { ...progress, placedStage, stage: maxStage(progress.stage, placedStage), updatedAt: now }
}

export function isRetentionDue(p: SkillProgress, now: number): boolean {
  return p.stage === 'mastered' && p.retentionDueAt !== null && now >= p.retentionDueAt
}

/** Applies a retention check result. Pass: Locked Mastery. Miss: stays Mastered, review recommended. */
export function applyRetention(p: SkillProgress, correctCount: number, now: number): SkillProgress {
  if (!isRetentionDue(p, now)) throw new Error('Retention check is not due')
  const passed = correctCount >= RETENTION.requiredCorrect
  const retention = [...p.retention, { at: now, passed }]
  if (passed) {
    return { ...p, stage: 'locked', lockedAt: now, retentionDueAt: null, retention, reviewRecommended: false, updatedAt: now }
  }
  return {
    ...p,
    stage: 'mastered',
    retention,
    reviewRecommended: true,
    retentionDueAt: now + RETENTION.retryAfterDays * DAY_MS,
    updatedAt: now,
  }
}

/** Which tiers a practice session should draw from, given the current stage. */
export function tiersForStage(stage: MasteryStage): Tier[] {
  switch (stage) {
    case 'not_started':
    case 'attempted':
      return ['basic', 'basic', 'standard', 'standard', 'standard']
    case 'familiar':
      return ['standard', 'standard', 'standard', 'advanced', 'conceptual']
    case 'proficient':
      return ['standard', 'advanced', 'advanced', 'conceptual', 'advanced']
    default:
      return ['advanced', 'advanced', 'conceptual', 'standard', 'advanced']
  }
}
