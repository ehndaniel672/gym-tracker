import Dexie from 'dexie'
import seed from './data/seed.json'

// On-device database (IndexedDB). Tables follow the PRD data model; sets are the source of truth (ADR 007).
export const db = new Dexie('gym-tracker')
db.version(1).stores({
  exercises: 'id, name, archived',
  routines: 'id, name',
  workouts: 'id, started, routine_id',
  workoutExercises: 'id, workout_id, exercise_id',
  sets: 'id, workout_exercise_id, exercise_id, completed_at',
  personalRecords: 'id, exercise_id, kind',
  bodyMetrics: 'id, date',
  settings: 'key',
})
db.version(2).stores({
  routines: 'id, name, order',
  workouts: 'id, started, ended, routine_id',
  workoutExercises: 'id, workout_id, exercise_id, [workout_id+order]',
  sets: 'id, workout_id, workout_exercise_id, exercise_id, completed_at',
})

const now = () => new Date().toISOString()
export const uid = () => crypto.randomUUID()

const DEFAULT_SETTINGS = { units: 'kg', plateIncrement: 2.5, dumbbellIncrement: 1, defaultRestSec: 120, speedUnit: 'kmh', warmupCard: true }

// Loads the preloaded exercise list and routines on first open, and refreshes them when the seed file changes
// (names, alternatives), keeping anything set on the phone (lb switch, archived).
export async function syncSeed() {
  await db.transaction('rw', db.exercises, db.routines, db.settings, async () => {
    const ver = await db.settings.get('seedVersion')
    if (ver && ver.value === seed.version) return
    const existing = new Map((await db.exercises.toArray()).map((e) => [e.id, e]))
    await db.exercises.bulkPut(
      seed.exercises.filter((e) => !existing.get(e.id)?.edited).map((e) => {
        const old = existing.get(e.id)
        return {
          ...e,
          archived: old ? old.archived : e.archived ? 1 : 0,
          show_lbs: old ? !!old.show_lbs : !!e.show_lbs,
          machine_note: old ? old.machine_note || '' : '',
          is_custom: false,
          updated_at: now(),
        }
      }),
    )
    const oldRoutines = new Map((await db.routines.toArray()).map((r) => [r.seed_name || r.name, r]))
    const deleted = (await db.settings.get('deletedSeedRoutines'))?.value || []
    await db.routines.bulkPut(
      seed.routines.filter((r) => !deleted.includes(r.name) && !oldRoutines.get(r.name)?.edited).map((r, i) => ({
        seed_name: r.name, ...r, id: oldRoutines.get(r.name)?.id || uid(), swaps: oldRoutines.get(r.name)?.swaps || {}, order: oldRoutines.get(r.name)?.order ?? seed.routines.indexOf(r), updated_at: now() })),
    )
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      if (!(await db.settings.get(key))) await db.settings.put({ key, value })
    }
    await db.settings.put({ key: 'seedVersion', value: seed.version })
  })
}

export async function getSetting(key) {
  const s = await db.settings.get(key)
  return s ? s.value : DEFAULT_SETTINGS[key]
}
export const setSetting = (key, value) => db.settings.put({ key, value })

// Asks the browser not to clear the app's data (PRD: durability).
export async function requestPersistence() {
  if (navigator.storage?.persist) return navigator.storage.persist()
  return false
}

export { now }
