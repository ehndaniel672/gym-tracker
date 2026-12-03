import { db, uid, now, getSetting } from './db'

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const SET_TYPES = ['working', 'warmup', 'drop', 'failure']
export const SET_TYPE_LABEL = { working: '', warmup: 'W', drop: 'D', failure: 'F' }

const num = (n) => String(Math.round(n * 100) / 100)
export const kgToLb = (kg) => Math.round(kg * 2.20462 * 10) / 10
export const kmhToMph = (k) => Math.round((k / 1.609344) * 10) / 10
export const mphToKmh = (m) => m * 1.609344

export const isBodyweight = (ex) => ex.equipment === 'bodyweight' && !ex.timed
export const isDumbbell = (ex) => /dumbbell/.test(ex.equipment || '')

export function fmtWeight(ex, kg) {
  if (kg == null) return '—'
  if (isBodyweight(ex)) return kg === 0 ? 'Bodyweight' : `Bodyweight + ${num(kg)} kg`
  if (ex.timed) return ''
  return `${num(kg)} kg`
}
export function repsUnit(ex) {
  return ex.timed === 'sec' ? 'sec' : ex.timed === 'min' ? 'min' : 'reps'
}
export function fmtSet(ex, s) {
  if (!s) return '—'
  if (ex.timed) return `${num(s.reps)} ${repsUnit(ex)}`
  return `${fmtWeight(ex, s.kg)} × ${s.reps}`
}
export const fmtNum = num

export async function weightStep(ex) {
  if (ex.timed) return 0
  if (isDumbbell(ex)) return getSetting('dumbbellIncrement')
  return getSetting('plateIncrement')
}
export const repsStep = (ex) => (ex.timed === 'sec' ? 5 : 1)

// "Last time" (F7): sets of this exercise from the most recent finished workout, warm-ups skipped.
export async function lastTimeSets(exerciseId, excludeWorkoutId) {
  const sets = await db.sets.where('exercise_id').equals(exerciseId).toArray()
  const byWorkout = new Map()
  for (const s of sets) {
    if (s.workout_id === excludeWorkoutId || s.set_type === 'warmup') continue
    if (!byWorkout.has(s.workout_id)) byWorkout.set(s.workout_id, [])
    byWorkout.get(s.workout_id).push(s)
  }
  if (!byWorkout.size) return []
  const workouts = (await db.workouts.bulkGet([...byWorkout.keys()])).filter((w) => w && w.ended)
  if (!workouts.length) return []
  workouts.sort((a, b) => (a.started < b.started ? 1 : -1))
  return byWorkout.get(workouts[0].id).sort((a, b) => a.set_index - b.set_index)
}

export function lowReps(range) {
  const m = String(range || '').match(/\d+/)
  return m ? Number(m[0]) : null
}

// Prefill for a set: last time's same set, else today's previous set, else the seed starting weight + low end of the rep range.
export function prefill(ex, we, index, last, todaySets) {
  const prev = todaySets.filter((s) => s.set_index < index).sort((a, b) => b.set_index - a.set_index)[0]
  const src = last.find((s) => s.set_index === index) || prev || last[last.length - 1]
  if (src) return { kg: src.kg, reps: src.reps }
  let kg = ex.start_kg
  if (kg == null && isBodyweight(ex)) kg = 0
  if (ex.timed) kg = 0
  const reps = lowReps(we.target_reps) ?? (ex.timed === 'sec' ? 30 : ex.timed === 'min' ? 10 : 10)
  return { kg, reps }
}

export async function startWorkout(routine) {
  const id = uid()
  const exercises = routine ? routine.exercises : []
  await db.transaction('rw', db.workouts, db.workoutExercises, async () => {
    await db.workouts.add({
      id,
      routine_id: routine ? routine.id : null,
      name: routine ? routine.name : 'Empty workout',
      started: now(),
      ended: null,
      current_index: 0,
      warmup: { status: 'pending' },
      updated_at: now(),
    })
    await db.workoutExercises.bulkAdd(
      exercises.map((x, i) => ({
        id: uid(),
        workout_id: id,
        exercise_id: (routine.swaps || {})[x.exercise] || x.exercise,
        original_exercise_id: (routine.swaps || {})[x.exercise] ? x.exercise : null,
        order: i,
        target_sets: x.sets,
        planned_sets: x.sets,
        target_reps: x.reps,
        rest_sec: x.rest,
        alternatives: x.alternatives || [],
      })),
    )
  })
  return id
}

export async function addExerciseToWorkout(workoutId, exerciseId) {
  const count = await db.workoutExercises.where('workout_id').equals(workoutId).count()
  await db.workoutExercises.add({
    id: uid(), workout_id: workoutId, exercise_id: exerciseId, order: count,
    target_sets: null, planned_sets: 3, target_reps: null, rest_sec: null, alternatives: [],
  })
  await db.workouts.update(workoutId, { current_index: count, updated_at: now() })
}

export async function logSet(we, index, { kg, reps, set_type, rpe }) {
  const rest = restSeconds(we.rest_sec, await getSetting('defaultRestSec'))
  await db.workouts.update(we.workout_id, { rest_ends_at: Date.now() + rest * 1000, rest_total: rest, updated_at: now() })
  const id = uid()
  await db.sets.add({
    id, workout_id: we.workout_id, workout_exercise_id: we.id, exercise_id: we.exercise_id,
    set_index: index, set_type, kg, reps, rpe: rpe ?? null, completed_at: now(), updated_at: now(),
  })
  if (index + 1 > (we.planned_sets || 0)) await db.workoutExercises.update(we.id, { planned_sets: index + 1 })
  return id
}

// Ends the workout; a workout with no logged sets is discarded (spec: Finishing 2).
export async function finishWorkout(workoutId) {
  const n = await db.sets.where('workout_id').equals(workoutId).count()
  if (n === 0) {
    await db.transaction('rw', db.workouts, db.workoutExercises, async () => {
      await db.workoutExercises.where('workout_id').equals(workoutId).delete()
      await db.workouts.delete(workoutId)
    })
    return false
  }
  await db.workouts.update(workoutId, { ended: now(), updated_at: now() })
  return true
}

export async function lastWarmup(excludeId) {
  const ws = await db.workouts.orderBy('started').reverse().toArray()
  const w = ws.find((x) => x.id !== excludeId && x.warmup && x.warmup.status === 'done')
  return w ? w.warmup : { minutes: 10, incline_pct: 8, speed_kmh: 5 }
}

export function restSeconds(v, fallback) {
  if (v == null || v === '') return fallback
  if (typeof v === 'number') return v
  const m = String(v).match(/^(\d+):(\d{2})$/)
  return m ? Number(m[1]) * 60 + Number(m[2]) : fallback
}

// Swap (F23): replace the exercise for this workout; remembered on the routine until swapped back.
export async function swapExercise(we, workout, targetId) {
  const original = we.original_exercise_id || we.exercise_id
  const undo = targetId === original
  await db.workoutExercises.update(we.id, {
    exercise_id: targetId,
    original_exercise_id: undo ? null : original,
  })
  if (workout.routine_id) {
    const r = await db.routines.get(workout.routine_id)
    if (r) {
      const swaps = { ...(r.swaps || {}) }
      if (undo) delete swaps[original]
      else swaps[original] = targetId
      await db.routines.update(r.id, { swaps, updated_at: now() })
    }
  }
}

export const normalize = (s) =>
  String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
