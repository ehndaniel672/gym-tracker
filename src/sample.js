import { db, uid, getSetting } from './db'
import { restSeconds } from './logic'

const DAY = 86400000
const WEEKDAY_INDEX = { Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6, Sunday: 0 }

// Small seeded random so the same sample looks the same each time.
function rng(seed) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

// Sample data (added 3 Dec): past workouts following the routines, with slow, uneven progress.
// Every sample workout carries sample: true so it can be removed without touching real ones.
export async function fillSampleData(months) {
  const [routines, exercises, plate, dumbbell] = await Promise.all([
    db.routines.orderBy('order').toArray(), db.exercises.toArray(), getSetting('plateIncrement'), getSetting('dumbbellIncrement'),
  ])
  const exMap = Object.fromEntries(exercises.map((e) => [e.id, e]))
  const rand = rng(months * 7919)
  const end = new Date(); end.setHours(0, 0, 0, 0)
  const start = new Date(end.getTime() - months * 30.4 * DAY); start.setHours(0, 0, 0, 0)
  const workouts = [], wes = [], sets = []
  // One workout a day at most: skip days that already have one (real or sample).
  const dayKey = (x) => { const t = new Date(x); return `${t.getFullYear()}-${t.getMonth()}-${t.getDate()}` }
  const busy = new Set((await db.workouts.toArray()).map((w) => dayKey(w.started)))

  for (let d = new Date(start); d < end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    for (const r of routines) {
      if (busy.has(dayKey(d))) break
      if (!r.weekday || WEEKDAY_INDEX[r.weekday] !== d.getDay() || !r.exercises.length) continue
      if (rand() < 0.12) continue // a missed workout now and then
      const progress = (d - start) / (end - start) // 0 → 1 over the period
      const startAt = new Date(d.getTime() + (17 + Math.floor(rand() * 3)) * 3600000 + Math.floor(rand() * 50) * 60000)
      busy.add(dayKey(d))
      const wid = uid()
      let t = startAt.getTime() + 10 * 60000
      r.exercises.forEach((x, i) => {
        const exId = (r.swaps || {})[x.exercise] || x.exercise
        const ex = exMap[exId]
        if (!ex) return
        const weid = uid()
        wes.push({ id: weid, workout_id: wid, exercise_id: exId, order: i, target_sets: x.sets, planned_sets: x.sets, target_reps: x.reps, rest_sec: x.rest, alternatives: x.alternatives || [], sample: true })
        const [lo, hi] = String(x.reps || '8-10').match(/\d+/g)?.map(Number) || [8, 10]
        const base = ex.start_kg ?? (ex.equipment === 'bodyweight' ? 0 : 20)
        const step = /dumbbell/.test(ex.equipment || '') ? dumbbell : plate
        for (let k = 0; k < (x.sets || 2); k++) {
          const raw = base * (0.82 + 0.25 * progress + (rand() - 0.5) * 0.04)
          const kg = ex.timed ? 0 : Math.max(0, Math.round(raw / step) * step)
          const reps = ex.timed ? Math.round((lo || 30) + (hi - lo || 30) * progress + rand() * 5) : Math.max(1, Math.round(lo + (hi - lo) * rand() - k * rand()))
          sets.push({ id: uid(), workout_id: wid, workout_exercise_id: weid, exercise_id: exId, set_index: k, set_type: 'working', kg, reps, rpe: null, completed_at: new Date(t).toISOString(), updated_at: new Date(t).toISOString(), sample: true })
          t += 60000 + restSeconds(x.rest, 120) * 1000
        }
      })
      workouts.push({
        id: wid, routine_id: r.id, name: r.name, started: startAt.toISOString(), ended: new Date(t).toISOString(), current_index: 0,
        warmup: rand() < 0.8 ? { status: 'done', minutes: 10, incline_pct: 8, speed_kmh: 5 } : { status: 'skipped' }, sample: true,
      })
    }
  }
  // Bodyweight (F16): a few mornings a week, slowly drifting down, skipping days that already have an entry.
  const bw = [], have = new Set((await db.bodyMetrics.toArray()).map((e) => e.id))
  for (let d = new Date(start); d < end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    if (rand() > 0.45) continue
    const id = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    if (have.has(id)) continue
    const progress = (d - start) / (end - start)
    bw.push({ id, date: id, kg: Math.round((80.5 - 2 * progress + (rand() - 0.5) * 1.2) * 10) / 10, sample: true })
  }
  await db.transaction('rw', db.workouts, db.workoutExercises, db.sets, db.bodyMetrics, async () => {
    await db.bodyMetrics.bulkAdd(bw)
    await db.workouts.bulkAdd(workouts)
    await db.workoutExercises.bulkAdd(wes)
    await db.sets.bulkAdd(sets)
  })
  return { workouts: workouts.length, sets: sets.length }
}

export async function sampleCount() {
  return db.workouts.filter((w) => !!w.sample).count()
}

export async function removeSampleData() {
  const ids = (await db.workouts.filter((w) => !!w.sample).toArray()).map((w) => w.id)
  await db.transaction('rw', db.workouts, db.workoutExercises, db.sets, db.bodyMetrics, async () => {
    await db.bodyMetrics.filter((e) => !!e.sample).delete()
    await db.sets.where('workout_id').anyOf(ids).delete()
    await db.workoutExercises.where('workout_id').anyOf(ids).delete()
    await db.workouts.bulkDelete(ids)
  })
  return ids.length
}
