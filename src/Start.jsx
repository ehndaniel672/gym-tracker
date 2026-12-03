import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { WEEKDAYS, startWorkout, finishWorkout } from './logic'

const sameDay = (iso) => new Date(iso).toDateString() === new Date().toDateString()

export default function Start({ onOpen, onSettings }) {
  const routines = useLiveQuery(() => db.routines.orderBy('order').toArray(), [], [])
  const exercises = useLiveQuery(() => db.exercises.toArray(), [], [])
  const open = useLiveQuery(() => db.workouts.filter((w) => !w.ended).first(), [])
  const last = useLiveQuery(async () => {
    const ws = await db.workouts.orderBy('started').reverse().filter((w) => !!w.ended).toArray()
    const w = ws[0]
    if (!w) return null
    const sets = await db.sets.where('workout_id').equals(w.id).count()
    const exs = new Set((await db.sets.where('workout_id').equals(w.id).toArray()).map((s) => s.workout_exercise_id)).size
    return { name: w.name, exs, sets }
  }, [])
  const names = Object.fromEntries(exercises.map((e) => [e.id, e.name]))
  const today = WEEKDAYS[new Date().getDay()]

  async function begin(routine) {
    if (open) return onOpen(open.id)
    onOpen(await startWorkout(routine))
  }

  return (
    <main className="screen">
      {open ? (
        <div className="continue-bar">
          <span>
            <strong>{open.name}</strong> in progress
            {!sameDay(open.started) ? <span className="muted small"> · started {new Date(open.started).toLocaleDateString('en-GB')}</span> : null}
          </span>
          <span className="row-gap">
            {!sameDay(open.started) ? (
              <button type="button" className="btn ghost small-btn" onClick={() => finishWorkout(open.id)}>Finish it</button>
            ) : null}
            <button type="button" className="btn accent small-btn" onClick={() => onOpen(open.id)}>Continue</button>
          </span>
        </div>
      ) : null}
      <header className="page-head">
        <div className="w-head">
          <h1>Start a workout</h1>
          <button type="button" className="btn ghost small-btn" aria-label="Settings" onClick={onSettings}>⚙</button>
        </div>
        <p className="muted">4-day split · 2 working sets per exercise</p>
      </header>
      <section className="list">
        {routines.map((r) => (
          <button type="button" key={r.id} className="card" onClick={() => begin(r)} disabled={!!open}>
            <span className="row">
              <strong>{r.name}</strong>
              <span className={r.weekday && r.weekday === today ? 'accent' : 'muted'}>
                {r.weekday === today ? 'Today' : r.weekday ? r.weekday.slice(0, 3) : 'Any day'}
              </span>
            </span>
            <span className="muted small">{r.exercises.map((x) => names[(r.swaps || {})[x.exercise] || x.exercise]).join(' · ')}</span>
          </button>
        ))}
      </section>
      <button type="button" className="btn ghost full" onClick={() => begin(null)} disabled={!!open}>Empty workout</button>
      {last ? (
        <p className="muted small status">Last workout: {last.name}, {last.exs} exercises, {last.sets} sets</p>
      ) : null}
    </main>
  )
}
