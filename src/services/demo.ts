import { data } from '../data'
import { seedDemoData } from '../data/seed'
import { now } from '../lib/clock'

export async function ensureSeeded(): Promise<void> {
  const schools = await data.schools.list()
  if (schools.length === 0) await seedDemoData(data, now())
}

/** "Reset demo data": wipe local storage + IndexedDB, reseed the sample school, reload. */
export async function resetDemoData(): Promise<void> {
  await data.wipe()
  try {
    localStorage.clear()
    sessionStorage.clear()
  } catch {
    // storage may be unavailable (private mode); IndexedDB was already wiped
  }
  await seedDemoData(data, Date.now())
  window.location.assign('/')
}
