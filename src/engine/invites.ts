import { DAY_MS, INVITE_CODE } from '../config/learning'
import type { InviteCode } from '../domain/types'
import type { Rng } from './generators/core'

/** No 0/O, 1/I/L to avoid misreading. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export function generateInviteCode(rng: Rng, taken: Set<string> = new Set()): string {
  for (;;) {
    let code = ''
    for (let i = 0; i < INVITE_CODE.length; i++) code += ALPHABET[rng.int(0, ALPHABET.length - 1)]
    if (!taken.has(code)) return code
  }
}

export function newInvite(code: string, studentId: string, createdBy: string, now: number): InviteCode {
  return { code, studentId, createdBy, createdAt: now, expiresAt: now + INVITE_CODE.validDays * DAY_MS, usedBy: null, usedAt: null }
}

export type InviteProblem = 'not_found' | 'expired' | 'used'

export function normaliseCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

/** Single-use, expiring codes. */
export function validateInvite(invite: InviteCode | undefined, now: number): InviteProblem | null {
  if (!invite) return 'not_found'
  if (invite.usedBy) return 'used'
  if (now > invite.expiresAt) return 'expired'
  return null
}

export const INVITE_MESSAGES: Record<InviteProblem, string> = {
  not_found: 'That code was not found. Check the letters and try again.',
  expired: 'That code has expired. Ask the teacher or school for a new one.',
  used: 'That code has already been used. Each code works once.',
}
