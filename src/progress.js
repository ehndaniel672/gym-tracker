import { db } from './db'
import { annotate, e1rm } from './prs'

const DAY = 86400000

// One point per workout for an exercise (week 6 spec). Warm-ups never count.
export async function sessionsFor(exerciseId) {
  const [sets, ex] = await Promise.all([db.sets.where('exercise_id').equals(exerciseId).toArray(), db.exercises.get(exerciseId)])
  const wids = [...new Set(sets.map((s) => s.workout_id))]
  const ws = Object.fromEntries((await db.workouts.bulkGet(wids)).filter(Boolean).map((w) => [w.id, w]))
  const marks = annotate(sets.filter((s) => ws[s.workout_id]), ex, ws)
  const by = new Map()
  for (const s of sets) {
    const w = ws[s.workout_id]
    if (!w || !w.ended || s.set_type === 'warmup') continue
    if (!by.has(w.id)) by.set(w.id, { workout: w, date: new Date(w.started), sets: [], record: false })
    const b = by.get(w.id)
    b.sets.push(s)
    if (marks.has(s.id)) b.record = true
  }
  const per = ex && ex.per_side ? 2 : 1
  const out = [...by.values()].map((b) => {
    const top = b.sets.reduce((m, s) => (!m || s.kg > m.kg || (s.kg === m.kg && s.reps > m.reps) ? s : m), null)
    const es = b.sets.map((s) => e1rm(s.kg || 0, s.reps)).filter((v) => v != null)
    return {
      ...b,
      sets: b.sets.sort((a, c) => a.set_index - c.set_index),
      e1rm: es.length ? Math.max(...es) : null,
      top,
      volume: b.sets.reduce((a, s) => a + (s.kg || 0) * per * s.reps, 0),
      best: Math.max(...b.sets.map((s) => s.reps || 0)),
    }
  })
  return { ex, sessions: out.sort((a, b) => a.date - b.date) }
}

export function metricValue(p, metric) {
  if (metric === 'e1rm') return p.e1rm
  if (metric === 'top') return p.top ? p.top.kg : null
  if (metric === 'volume') return p.volume
  return p.best
}

// Change in Est. 1RM over the last `days`: best inside the window minus best before it.
export function e1rmChange(sessions, days = 28, now = Date.now()) {
  const start = now - days * DAY
  const inside = sessions.filter((s) => s.date >= start && s.e1rm != null).map((s) => s.e1rm)
  const before = sessions.filter((s) => s.date < start && s.e1rm != null).map((s) => s.e1rm)
  if (!inside.length || !before.length) return null
  return Math.max(...inside) - Math.max(...before)
}

export async function loggedExercises() {
  const sets = await db.sets.toArray()
  const ws = Object.fromEntries((await db.workouts.toArray()).map((w) => [w.id, w]))
  const last = {}
  for (const s of sets) {
    const w = ws[s.workout_id]
    if (!w || !w.ended) continue
    if (!last[s.exercise_id] || w.started > last[s.exercise_id]) last[s.exercise_id] = w.started
  }
  return last
}

// One pass over all sets for the Progress list: last date and 4-week Est. 1RM change per exercise.
export async function progressOverview() {
  const [sets, workouts] = await Promise.all([db.sets.toArray(), db.workouts.toArray()])
  const ws = Object.fromEntries(workouts.filter((w) => w.ended).map((w) => [w.id, w]))
  const per = {}
  for (const s of sets) {
    const w = ws[s.workout_id]
    if (!w || s.set_type === 'warmup') continue
    const x = (per[s.exercise_id] ||= { last: w.started, byWorkout: {} })
    if (w.started > x.last) x.last = w.started
    const e = e1rm(s.kg || 0, s.reps)
    const k = (x.byWorkout[w.id] ||= { date: new Date(w.started), e1rm: null })
    if (e != null && (k.e1rm == null || e > k.e1rm)) k.e1rm = e
  }
  const out = {}
  for (const [id, x] of Object.entries(per)) out[id] = { last: x.last, change: e1rmChange(Object.values(x.byWorkout)) }
  return out
}
