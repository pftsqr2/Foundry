import type { Rng } from './generators/core'

/** Safe, pre-screened words only. Students pick from generated options or ask a teacher to approve one. */
export const ADJECTIVES = [
  'Brave', 'Calm', 'Clever', 'Cosmic', 'Curious', 'Daring', 'Eager', 'Fancy', 'Gentle', 'Golden',
  'Happy', 'Jolly', 'Kind', 'Lucky', 'Mighty', 'Nimble', 'Quick', 'Quiet', 'Rapid', 'Shiny',
  'Sunny', 'Swift', 'Witty', 'Zesty', 'Bright', 'Bold', 'Cheerful', 'Steady', 'Sparkly', 'Noble',
]

export const ANIMALS = [
  'Otter', 'Falcon', 'Panda', 'Koala', 'Lynx', 'Dolphin', 'Gecko', 'Heron', 'Ibis', 'Jaguar',
  'Lemur', 'Moose', 'Narwhal', 'Owl', 'Penguin', 'Quokka', 'Raven', 'Seal', 'Tiger', 'Walrus',
  'Yak', 'Zebra', 'Badger', 'Beaver', 'Bison', 'Crane', 'Fox', 'Hare', 'Orca', 'Puffin',
]

export function generateNickname(rng: Rng, taken: Set<string> = new Set()): string {
  for (let i = 0; i < 200; i++) {
    const name = `${rng.pick(ADJECTIVES)}${rng.pick(ANIMALS)}`
    if (!taken.has(name)) return name
  }
  return `${rng.pick(ADJECTIVES)}${rng.pick(ANIMALS)}${rng.int(10, 99)}`
}

export function nicknameOptions(rng: Rng, taken: Set<string>, count = 4): string[] {
  const out = new Set<string>()
  while (out.size < count) out.add(generateNickname(rng, new Set([...taken, ...out])))
  return [...out]
}

/** A custom nickname request must be short, letters/numbers only. A teacher still approves it. */
export function isAcceptableCustomNickname(name: string): boolean {
  return /^[A-Za-z][A-Za-z0-9]{2,19}$/.test(name)
}
