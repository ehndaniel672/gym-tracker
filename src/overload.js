import { db } from './db'
import { isBodyweight, weightStep } from './logic'

const DAY = 86400000

// Working sets of an exercise from its last finished workouts, newest first: [[sets…], [sets…]].
async function recentSessions(exerciseId, excludeWorkoutId, n = 2) {
  const sets = (await db.sets.where('exercise_id').equals(exerciseId).toArray())
    .filter((s) => s.workout_id !== excludeWorkoutId && s.set_type !== 'warmup')
  const by = new Map()
  for (const s of sets) { if (!by.has(s.workout_id)) by.set(s.workout_id, []); by.get(s.workout_id).push(s) }
  const ws = (await db.workouts.bulkGet([...by.keys()])).filter((w) => w && w.ended)
  ws.sort((a, b) => (a.started < b.started ? 1 : -1))
  return ws.slice(0, n).map((w) => by.get(w.id).sort((a, b) => a.set_index - b.set_index))
}

export function repRange(target, fallbackReps) {
  const m = String(target || '').match(/\d+/g)
  if (m && m.length) return [Number(m[0]), Number(m[m.length - 1])]
  return fallbackReps ? [fallbackReps, fallbackReps + 1] : null
}

const roundTo = (v, step) => (step ? Math.round(v / step) * step : Math.round(v * 2) / 2)

// Overload suggestion (F17), double progression on the rep range:
// every set at the top → one step heavier, bottom of the range; every set at least the bottom → one more rep;
// a set below the bottom → same again; two workouts in a row below the bottom → about 10% lighter.
export async function suggestNext(ex, we, excludeWorkoutId) {
  const [last, prev] = await recentSessions(ex.id, excludeWorkoutId)
  if (!last || !last.length) return null
  const kg = Math.max(...last.map((s) => s.kg || 0))
  const top = last.filter((s) => (s.kg || 0) === kg)
  const reps = top.map((s) => s.reps || 0)
  const [lo, hi] = repRange(we && we.target_reps, Math.max(...reps))
  const lastText = reps.join(', ')
  const below = (sets) => {
    const k = Math.max(...sets.map((s) => s.kg || 0))
    return sets.filter((s) => (s.kg || 0) === k).some((s) => (s.reps || 0) < lo)
  }

  if (ex.timed) {
    const best = Math.max(...reps)
    if (reps.every((r) => r >= hi)) return { kg: 0, reps: best + (ex.timed === 'sec' ? 5 : 1), kind: 'up', lastText }
    return { kg: 0, reps: best, kind: 'same', lastText }
  }
  if (isBodyweight(ex) && !kg) {
    return { kg: 0, reps: Math.max(...reps) + 1, kind: 'rep', lastText }
  }
  if (reps.every((r) => r >= hi)) {
    const step = await weightStep(ex)
    return { kg: roundTo(kg + step, step), reps: lo, kind: 'up', lastText }
  }
  if (reps.every((r) => r >= lo)) {
    return { kg, reps: Math.min(hi, Math.min(...reps) + 1), kind: 'rep', lastText }
  }
  if (prev && prev.length && below(prev)) {
    const step = await weightStep(ex)
    const down = roundTo(kg * 0.9, step)
    return { kg: down < kg ? down : Math.max(0, kg - step), reps: lo, kind: 'down', lastText }
  }
  return { kg, reps: lo, kind: 'same', lastText }
}

// Monday 00:00 of the week that holds `d`.
export function weekStart(d) {
  const t = new Date(d); t.setHours(0, 0, 0, 0)
  t.setDate(t.getDate() - ((t.getDay() + 6) % 7))
  return t
}

export const MUSCLE_ORDER = ['chest', 'back', 'shoulders', 'rear delts', 'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'quads', 'hamstrings', 'glutes', 'calves']

// Weekly sets by muscle group (F15): a working set counts 1 for primary muscles, 0.5 for secondary.
// Returns { weeks: [Date…] (oldest first), byMuscle: { muscle: [n per week] } } for the last `count` weeks.
export async function muscleVolume(count = 8) {
  const thisWeek = weekStart(new Date())
  const from = new Date(thisWeek.getTime()); from.setDate(from.getDate() - 7 * (count - 1))
  const weeks = Array.from({ length: count }, (_, i) => { const w = new Date(from); w.setDate(w.getDate() + 7 * i); return w })
  const [exercises, workouts] = await Promise.all([db.exercises.toArray(), db.workouts.where('started').aboveOrEqual(from.toISOString()).toArray()])
  const exMap = Object.fromEntries(exercises.map((e) => [e.id, e]))
  const byMuscle = Object.fromEntries(MUSCLE_ORDER.map((m) => [m, Array(count).fill(0)]))
  const done = workouts.filter((w) => w.ended || w.id)
  const wIndex = new Map(done.map((w) => [w.id, Math.floor((weekStart(new Date(w.started)) - from) / (7 * DAY) + 0.01)]))
  if (!done.length) return { weeks, byMuscle }
  const sets = await db.sets.where('workout_id').anyOf([...wIndex.keys()]).toArray()
  for (const s of sets) {
    if (s.set_type === 'warmup') continue
    const i = wIndex.get(s.workout_id), ex = exMap[s.exercise_id]
    if (i == null || i < 0 || i >= count || !ex) continue
    for (const m of ex.muscles_primary || []) if (byMuscle[m]) byMuscle[m][i] += 1
    for (const m of ex.muscles_secondary || []) if (byMuscle[m]) byMuscle[m][i] += 0.5
  }
  return { weeks, byMuscle }
}
