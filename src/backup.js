import { db, now, syncSeed } from './db'

const TABLES = ['exercises', 'routines', 'workouts', 'workoutExercises', 'sets', 'personalRecords', 'bodyMetrics', 'settings']
const SAFETY_KEY = 'restoreSafetyCopy'
const today = () => new Date().toISOString().slice(0, 10)

async function dump() {
  const tables = {}
  for (const t of TABLES) {
    tables[t] = await db[t].toArray()
    if (t === 'settings') tables[t] = tables[t].filter((s) => s.key !== SAFETY_KEY)
  }
  return tables
}

const countsOf = (tables) => ({
  exercises: (tables.exercises || []).length,
  routines: (tables.routines || []).length,
  workouts: (tables.workouts || []).length,
  sets: (tables.sets || []).length,
})

// Shares files through the iPhone share sheet ("Save to Files"); falls back to a download elsewhere.
async function deliver(files) {
  if (navigator.canShare && navigator.canShare({ files })) {
    try {
      await navigator.share({ files })
      return true
    } catch (e) {
      if (e && e.name === 'AbortError') return false
    }
  }
  for (const [i, f] of files.entries()) {
    if (i) await new Promise((r) => setTimeout(r, 600))
    const a = document.createElement('a')
    a.href = URL.createObjectURL(f)
    a.download = f.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  return true
}

export async function exportBackup() {
  const tables = await dump()
  const body = { app: 'gym-tracker', version: 1, exported_at: now(), counts: countsOf(tables), tables }
  const file = new File([JSON.stringify(body)], `gym-backup-${today()}.json`, { type: 'application/json' })
  const ok = await deliver([file])
  if (ok) await db.settings.put({ key: 'lastBackupAt', value: now() })
  return ok
}

const csvCell = (v) => {
  if (v == null) return ''
  const s = String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const csv = (rows) => '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\n')

// Total load: per-side weights count twice; warm-up sets are left out.
export const setVolume = (s, ex) => (s.set_type === 'warmup' || ex?.timed ? 0 : (s.kg || 0) * (ex?.per_side ? 2 : 1) * (s.reps || 0))

export async function exportCsv() {
  const [exercises, workouts, sets] = await Promise.all([db.exercises.toArray(), db.workouts.toArray(), db.sets.toArray()])
  const exMap = Object.fromEntries(exercises.map((e) => [e.id, e]))
  const wMap = Object.fromEntries(workouts.map((w) => [w.id, w]))
  const done = workouts.filter((w) => w.ended).sort((a, b) => (a.started < b.started ? -1 : 1))
  const doneIds = new Set(done.map((w) => w.id))
  const setRows = sets
    .filter((s) => doneIds.has(s.workout_id))
    .sort((a, b) => (a.completed_at < b.completed_at ? -1 : 1))
    .map((s) => {
      const w = wMap[s.workout_id]
      const e = exMap[s.exercise_id] || {}
      return [w.started.slice(0, 10), w.name, e.name, e.name_en, s.set_index + 1, s.set_type, e.timed ? '' : s.kg, s.reps, s.rpe ?? '']
    })
  const setsFile = csv([['Date', 'Routine', 'Exercise', 'Exercise (English)', 'Set', 'Type', 'kg', 'Reps', 'RPE'], ...setRows])
  const workoutRows = done.map((w) => {
    const ws = sets.filter((s) => s.workout_id === w.id)
    const vol = ws.reduce((a, s) => a + setVolume(s, exMap[s.exercise_id]), 0)
    const mins = Math.round((new Date(w.ended) - new Date(w.started)) / 60000)
    const wu = w.warmup && w.warmup.status === 'done'
      ? `${w.warmup.minutes} min · ${w.warmup.incline_pct} % · ${Math.round(w.warmup.speed_kmh * 10) / 10} km/h`
      : w.warmup && w.warmup.status === 'skipped' ? 'skipped' : ''
    return [w.started.slice(0, 10), w.name, mins, new Set(ws.map((s) => s.workout_exercise_id)).size, ws.length, Math.round(vol), wu, w.note || '']
  })
  const workoutsFile = csv([['Date', 'Routine', 'Duration (min)', 'Exercises', 'Sets', 'Total volume (kg)', 'Warm-up', 'Note'], ...workoutRows])
  const d = today()
  const ok = await deliver([
    new File([setsFile], `gym-sets-${d}.csv`, { type: 'text/csv' }),
    new File([workoutsFile], `gym-workouts-${d}.csv`, { type: 'text/csv' }),
  ])
  if (ok) await db.settings.put({ key: 'lastBackupAt', value: now() })
  return ok
}

export function parseBackup(text) {
  let data
  try { data = JSON.parse(text) } catch { return null }
  if (!data || data.app !== 'gym-tracker' || !data.tables || !Array.isArray(data.tables.exercises)) return null
  return { ...data, counts: countsOf(data.tables) }
}

async function replaceAll(tables) {
  await db.transaction('rw', TABLES.map((t) => db[t]), async () => {
    const safety = await db.settings.get(SAFETY_KEY)
    for (const t of TABLES) {
      await db[t].clear()
      if (tables[t] && tables[t].length) await db[t].bulkAdd(tables[t])
    }
    if (safety) await db.settings.put(safety)
  })
}

// Restore (F18): keeps a safety copy of the current data first, then replaces everything.
export async function restoreBackup(data) {
  const open = await db.workouts.filter((w) => !w.ended).count()
  if (open) throw new Error('Finish the workout in progress first.')
  const current = await dump()
  await db.settings.put({ key: SAFETY_KEY, value: { saved_at: now(), tables: current } })
  await replaceAll(data.tables)
  await syncSeed()
}

export async function undoRestore() {
  const copy = await db.settings.get(SAFETY_KEY)
  if (!copy) return
  await replaceAll(copy.value.tables)
  await db.settings.delete(SAFETY_KEY)
}

export async function hasSafetyCopy() {
  return !!(await db.settings.get(SAFETY_KEY))
}

// Clear test data (added 3 Dec): workouts go, exercises, routines, swaps and settings stay.
export async function workoutCounts() {
  return { workouts: await db.workouts.count(), sets: await db.sets.count() }
}
export async function deleteAllWorkouts() {
  await db.transaction('rw', db.workouts, db.workoutExercises, db.sets, db.personalRecords, async () => {
    await db.workouts.clear()
    await db.workoutExercises.clear()
    await db.sets.clear()
    await db.personalRecords.clear()
  })
}
