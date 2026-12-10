import { describe, expect, it } from 'vitest'
import { DAY_MS } from '../config/learning'
import { createRng } from './generators/core'
import { generateInviteCode, newInvite, normaliseCode, validateInvite } from './invites'

describe('invite codes', () => {
  it('generates short unambiguous unique codes', () => {
    const rng = createRng(3)
    const taken = new Set<string>()
    for (let i = 0; i < 200; i++) taken.add(generateInviteCode(rng, taken))
    expect(taken.size).toBe(200)
    for (const c of taken) expect(c).toMatch(/^[A-HJKMNP-Z2-9]{6}$/)
  })
  it('is single-use and expires', () => {
    const inv = newInvite('ABC234', 's1', 't1', 0)
    expect(validateInvite(inv, DAY_MS)).toBeNull()
    expect(validateInvite(inv, 8 * DAY_MS)).toBe('expired')
    expect(validateInvite({ ...inv, usedBy: 'p1' }, DAY_MS)).toBe('used')
    expect(validateInvite(undefined, 0)).toBe('not_found')
  })
  it('normalises typed codes', () => {
    expect(normaliseCode(' abc-234 ')).toBe('ABC234')
  })
})
