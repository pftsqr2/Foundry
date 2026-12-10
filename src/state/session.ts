import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { data } from '../data'
import type { Role } from '../domain/types'
import { setClockOffsetDays } from '../lib/clock'

export interface SessionState {
  role: Role
  /** Selected demo user per role (simulated sign-in). */
  userIds: Record<Role, string | null>
  clockOffsetDays: number
  /** Bumped after every write so views re-read from the repositories. */
  version: number
  setRole(role: Role): void
  setUser(role: Role, id: string | null): void
  advanceClock(days: number): void
  resetClock(): void
  bump(): void
}

export const DEFAULT_USERS: Record<Role, string | null> = {
  student: 'stu-mw-0',
  teacher: 'tch-rivera',
  admin: 'admin-1',
  parent: 'parent-brooks',
}

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      role: 'student',
      userIds: { ...DEFAULT_USERS },
      clockOffsetDays: 0,
      version: 0,
      setRole: (role) => set({ role }),
      setUser: (role, id) => set((s) => ({ userIds: { ...s.userIds, [role]: id } })),
      advanceClock: (days) =>
        set((s) => {
          const clockOffsetDays = s.clockOffsetDays + days
          setClockOffsetDays(clockOffsetDays)
          return { clockOffsetDays, version: s.version + 1 }
        }),
      resetClock: () =>
        set((s) => {
          setClockOffsetDays(0)
          return { clockOffsetDays: 0, version: s.version + 1 }
        }),
      bump: () => set((s) => ({ version: s.version + 1 })),
    }),
    {
      name: 'mathfoundry-session',
      // Persisted to IndexedDB through the data layer's key-value store.
      storage: createJSONStorage(() => data.kv),
      partialize: (s) => ({ role: s.role, userIds: s.userIds, clockOffsetDays: s.clockOffsetDays }),
      onRehydrateStorage: () => (state) => {
        if (state) setClockOffsetDays(state.clockOffsetDays)
      },
    },
  ),
)

export function currentUserId(role: Role): string | null {
  return useSession.getState().userIds[role]
}
