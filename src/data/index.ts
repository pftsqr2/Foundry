import { createDexieDataLayer } from './dexie'
import type { DataLayer } from './repos'

/** The single data layer the app uses. Swap this line to change backends. */
export const data: DataLayer = createDexieDataLayer()
