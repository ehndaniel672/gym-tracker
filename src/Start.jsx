import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { WEEKDAYS, startWorkout, finishWorkout, lastTimeSets, fmtSet, restSeconds } from './logic'
import { ExName } from './ui'
import { Figure } from './Visual'
import { BackupReminder } from './Reminder'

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

  const [preview, setPreview] = useState(undefined) // undefined = none, null = empty workout, routine object
  useEffect(() => { window.scrollTo(0, 0) }, [preview])

  async function begin(routine) {
    if (open) return onOpen(open.id)
    onOpen(await startWorkout(routine))
  }

  if (preview !== undefined) {
    return <Preview routine={preview} onBack={() => setPreview(undefined)} onStart={() => begin(preview)} today={today} />
  }

  return (
    <main className="screen with-tabs">
      {open && !sameDay(open.started) ? (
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
      <BackupReminder />
      <header className="page-head">
        <h1>Start a workout</h1>
        <p className="muted">4-day split · 2 working sets per exercise</p>
      </header>
      <section className="list">
        {routines.map((r) => (
          <button type="button" key={r.id} className="card" onClick={() => setPreview(r)} disabled={!!open}>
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
      <button type="button" className="btn ghost full" onClick={() => setPreview(null)} disabled={!!open}>Empty workout</button>
      {last ? (
        <p className="muted small status">Last workout: {last.name}, {last.exs} exercises, {last.sets} sets</p>
      ) : null}
    </main>
  )
}

// Preview before starting (found while testing, 3 Dec): nothing starts until "Start workout".
function Preview({ routine, onBack, onStart, today }) {
  // Names come straight from the exercise list so the rows show at once; "last time" fills in after (bug 3 Dec).
  const exList = useLiveQuery(() => db.exercises.toArray(), [], null)
  const exMap = exList ? Object.fromEntries(exList.map((e) => [e.id, e])) : {}
  const items = routine ? routine.exercises.map((x) => {
    const id = (routine.swaps || {})[x.exercise] || x.exercise
    return { x, id, ex: exMap[id], orig: id !== x.exercise ? exMap[x.exercise] : null }
  }) : []
  const lastMap = useLiveQuery(async () => {
    if (!routine) return {}
    const ids = [...new Set(routine.exercises.map((x) => (routine.swaps || {})[x.exercise] || x.exercise))]
    const lasts = await Promise.all(ids.map((id) => lastTimeSets(id, null)))
    return Object.fromEntries(ids.map((id, k) => [id, lasts[k]]))
  }, [routine], {})
  const rows = items.map((r) => ({ ...r, last: lastMap[r.id] }))
  const warm = useLiveQuery(() => db.settings.get('warmupCard'), [])
  const sets = routine ? routine.exercises.reduce((a, x) => a + (x.sets || 0), 0) : 0
  const mins = routine
    ? Math.round(routine.exercises.reduce((a, x) => a + (x.sets || 0) * (restSeconds(x.rest, 120) + 45), 0) / 60) + (warm?.value === false ? 0 : 10)
    : 0
  const fmtRest = (v) => { const r = restSeconds(v, 120); return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}` }

  return (
    <main className="screen with-tabs">
      <header className="w-head">
        <div>
          <h1>{routine ? routine.name : 'Empty workout'}</h1>
          <p className="muted small">
            {routine ? `${routine.weekday ? (routine.weekday === today ? 'Today' : routine.weekday) : 'Any day'} · ${routine.exercises.length} exercises · ${sets} sets · about ${mins} min` : 'Add exercises as you go.'}
          </p>
        </div>
        <button type="button" className="btn ghost small-btn" onClick={onBack}>Back</button>
      </header>
      {routine ? (
        <section className="scroll">
          {!exList ? <p className="muted">Loading…</p> : null}
          {rows.map(({ x, ex, orig, last }, i) => ex ? (
            <div key={i} className="list-row preview-row">
              <span className="thumb"><Figure ex={ex} width={52} height={40} label={false} /></span>
              <span className="exname">
                <ExName ex={ex} />
                {orig ? <span className="accent small">Swapped in for {orig.name}</span> : null}
                <span className="muted small">{x.sets} × {String(x.reps || '').replace('-', '–')} · rest {fmtRest(x.rest)}{last && last.length ? ` · last ${fmtSet(ex, last[0])}` : ''}</span>
              </span>
            </div>
          ) : null)}
        </section>
      ) : null}
      <div className="grow-space" />
      <div className="bottom-action above-tabs">
        <button type="button" className="btn accent big-btn" onClick={onStart}>Start workout</button>
      </div>
    </main>
  )
}
