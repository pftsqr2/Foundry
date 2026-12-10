import { useEffect, useState } from 'react'
import { useSession } from './session'

/**
 * Runs an async repository query and re-runs it whenever data changes
 * (session.version) or the deps change.
 */
export function useLive<T>(query: () => Promise<T>, deps: unknown[]): T | undefined {
  const version = useSession((s) => s.version)
  const [value, setValue] = useState<T>()
  useEffect(() => {
    let alive = true
    query().then((v) => {
      if (alive) setValue(v)
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, ...deps])
  return value
}
