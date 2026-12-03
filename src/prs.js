import { db } from './db'
import { fmtNum } from './logic'

// PR rules (week 5 spec). Records are calculated from sets every time (ADR 007), never stored.
export const PR_LABEL = { heaviest: 'Heaviest weight', e1rm: 'Best 1RM', reps: 'Most reps', volume: 'Highest volume', longest: 'Longest time' }
export const e1rm = (kg, reps) => (reps >= 1 && reps <= 12 ? kg * (1 + reps / 30) : null)

const counts = (s) => s.set_type !== 'warmup'

// Walks every set of one exercise in time order and marks the ones that beat all earlier sets.
// Returns Map(set_id -> [{kind, value, was}]).
export function annotate(sets, ex, workouts) {
  const list = sets.filter((s) => counts(s) && workouts[s.workout_id]).sort((a, b) => (a.completed_at < b.completed_at ? -1 : 1))
  const out = new Map()
  const perSide = ex && ex.per_side ? 2 : 1
  let best = null // { heaviest, e1rm, longest, reps: {kg: reps}, volume }
  const volByWorkout = {}
  const volFlagged = new Set()
  let bestVolume = 0
  let currentWorkout = null
  const firstWorkout = list.length ? list[0].workout_id : null
  for (const s of list) {
    if (s.workout_id !== currentWorkout) {
      // a new workout starts: the previous workout's total becomes a volume record to beat
      if (currentWorkout && volByWorkout[currentWorkout] > bestVolume) bestVolume = volByWorkout[currentWorkout]
      currentWorkout = s.workout_id
    }
    const kinds = []
    const kg = s.kg || 0
    // First workout with this exercise is the baseline: no PRs (spec review).
    if (best && s.workout_id !== firstWorkout) {
      if (ex && ex.timed) {
        if (s.reps > best.longest) kinds.push({ kind: 'longest', value: s.reps, was: best.longest })
      } else {
        if (kg > best.heaviest) kinds.push({ kind: 'heaviest', value: kg, was: best.heaviest })
        const e = e1rm(kg, s.reps)
        if (e != null && best.e1rm != null && e > best.e1rm + 1e-9) kinds.push({ kind: 'e1rm', value: e, was: best.e1rm })
        const prevReps = best.reps[kg]
        if (prevReps != null && s.reps > prevReps) kinds.push({ kind: 'reps', value: s.reps, was: prevReps, kg })
      }
    }
    // volume: running total of this workout against the best earlier workout, flagged once per workout
    volByWorkout[s.workout_id] = (volByWorkout[s.workout_id] || 0) + (ex && ex.timed ? 0 : kg * perSide * s.reps)
    if (s.workout_id !== firstWorkout && bestVolume > 0 && !volFlagged.has(s.workout_id) && volByWorkout[s.workout_id] > bestVolume) {
      volFlagged.add(s.workout_id)
      kinds.push({ kind: 'volume', value: volByWorkout[s.workout_id], was: bestVolume })
    }
    if (kinds.length) out.set(s.id, kinds)
    // update bests with this set
    if (!best) best = { heaviest: -1, e1rm: null, longest: -1, reps: {} }
    best.heaviest = Math.max(best.heaviest, kg)
    best.longest = Math.max(best.longest, s.reps || 0)
    const e = e1rm(kg, s.reps)
    if (e != null) best.e1rm = best.e1rm == null ? e : Math.max(best.e1rm, e)
    best.reps[kg] = Math.max(best.reps[kg] ?? 0, s.reps || 0)
  }
  return out
}

export async function prsForExercise(exerciseId) {
  const [sets, ex] = await Promise.all([db.sets.where('exercise_id').equals(exerciseId).toArray(), db.exercises.get(exerciseId)])
  const wids = [...new Set(sets.map((s) => s.workout_id))]
  const ws = Object.fromEntries((await db.workouts.bulkGet(wids)).filter(Boolean).map((w) => [w.id, w]))
  return annotate(sets.filter((s) => ws[s.workout_id]), ex, ws)
}

// All PR marks for the sets of one workout: Map(set_id -> kinds).
export async function prsForWorkout(workoutId) {
  const sets = await db.sets.where('workout_id').equals(workoutId).toArray()
  const out = new Map()
  for (const exId of new Set(sets.map((s) => s.exercise_id))) {
    const m = await prsForExercise(exId)
    for (const s of sets) if (m.has(s.id)) out.set(s.id, m.get(s.id))
  }
  return out
}

export function prText(kinds, ex) {
  const side = ex && ex.per_side ? ' / side' : ''
  const v = (k) =>
    k.kind === 'reps' ? `${k.value} reps at ${fmtNum(k.kg)} kg (was ${k.was})`
      : k.kind === 'volume' ? `${Math.round(k.value)} kg (was ${Math.round(k.was)} kg)`
        : k.kind === 'longest' ? `${k.value} (was ${k.was})`
          : `${fmtNum(Math.round(k.value * 10) / 10)} kg${side} (was ${fmtNum(Math.round(k.was * 10) / 10)} kg)`
  const first = kinds[0]
  const rest = kinds.slice(1).map((k) => PR_LABEL[k.kind])
  return `${PR_LABEL[first.kind]} ${v(first)}${rest.length ? ' + ' + rest.join(' + ') : ''}`
}
