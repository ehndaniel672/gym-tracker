import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { fmtSet } from './logic'
import { PR_LABEL, prsForWorkout } from './prs'
import { setVolume } from './backup'
import { ExName, Sheet, NoteSheet } from './ui'
import { EditSet } from './Workout'

const COLORS = ['#C6F432', '#6EC8FF', '#FFB86B', '#C9A7FF', '#7BE0B0', '#FF8E8E']
const WEEKLY_GOAL = 4
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
const mondayOf = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x }
const fmtDay = (iso) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const minutes = (w) => (w.ended ? Math.max(1, Math.round((new Date(w.ended) - new Date(w.started)) / 60000)) : null)

// History (F14): month calendar, weekly count, workout list, detail.
export default function History({ onContinue }) {
  const workouts = useLiveQuery(() => db.workouts.orderBy('started').reverse().toArray(), [], [])
  const routines = useLiveQuery(() => db.routines.orderBy('order').toArray(), [], [])
  const stats = useLiveQuery(async () => {
    const [sets, exs] = await Promise.all([db.sets.toArray(), db.exercises.toArray()])
    const exMap = Object.fromEntries(exs.map((e) => [e.id, e]))
    const by = {}
    for (const s of sets) {
      const b = (by[s.workout_id] ||= { sets: 0, vol: 0 })
      b.sets++
      b.vol += setVolume(s, exMap[s.exercise_id])
    }
    return by
  }, [], {})
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [day, setDay] = useState(null)
  const [open, setOpen] = useState(null)
  useEffect(() => { window.scrollTo(0, 0) }, [open])

  const color = (w) => {
    const i = routines.findIndex((r) => r.id === w.routine_id)
    return i >= 0 ? COLORS[i % COLORS.length] : '#9AA1AC'
  }
  const byDay = useMemo(() => {
    const m = {}
    for (const w of workouts) (m[dayKey(new Date(w.started))] ||= []).push(w)
    return m
  }, [workouts])
  const weekStart = mondayOf(new Date())
  const thisWeek = workouts.filter((w) => w.ended && new Date(w.started) >= weekStart).length

  const first = new Date(month)
  const lead = (first.getDay() + 6) % 7
  const daysIn = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells = [...Array(lead).fill(null), ...Array.from({ length: daysIn }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))]
  const todayKey = dayKey(new Date())
  const list = day ? byDay[day] || [] : workouts

  if (open) return <WorkoutDetail workoutId={open} onBack={() => setOpen(null)} />
  return (
    <main className="screen with-tabs">
      <header className="page-head"><h1>History</h1></header>
      <p className={thisWeek >= WEEKLY_GOAL ? 'accent' : 'muted'}>This week: {thisWeek} of {WEEKLY_GOAL} workouts</p>
      <section className="panel">
        <div className="w-head">
          <button type="button" className="btn ghost small-btn" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button>
          <strong>{month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</strong>
          <button type="button" className="btn ghost small-btn" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button>
        </div>
        <div className="cal">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i} className="cal-head">{d}</span>)}
          {cells.map((d, i) => {
            if (!d) return <span key={i} />
            const k = dayKey(d)
            const ws = byDay[k] || []
            return (
              <button type="button" key={i} aria-label={d.toDateString() + (ws.length ? `, ${ws.length} workout` : '')}
                className={'cal-day' + (k === todayKey ? ' today' : '') + (k === day ? ' sel' : '')}
                onClick={() => setDay(k === day ? null : k)}>
                <span>{d.getDate()}</span>
                <span className="dots">{ws.map((w) => <i key={w.id} style={{ background: color(w) }} />)}</span>
              </button>
            )
          })}
        </div>
      </section>
      <section className="scroll">
        {!list.length ? <p className="muted">{day ? 'No workout on this day.' : 'No workouts yet.'}</p> : null}
        {list.map((w) => {
          const st = stats[w.id] || { sets: 0, vol: 0 }
          return (
            <button type="button" key={w.id} className="list-row hist-row" onClick={() => (w.ended ? setOpen(w.id) : onContinue(w.id))}>
              <span className="exname">
                <span className="ex-hu"><i className="dot" style={{ background: color(w) }} />{w.name}</span>
                <span className="ex-en">{fmtDay(w.started)}{w.ended ? ` · ${minutes(w)} min · ${st.sets} sets · ${Math.round(st.vol).toLocaleString('en-GB')} kg` : ' · In progress'}</span>
                {w.note ? <span className="hist-note">“{w.note}”</span> : null}
              </span>
              {w.ended ? <PrCount workoutId={w.id} /> : <span className="accent small">Continue</span>}
            </button>
          )
        })}
      </section>
    </main>
  )
}

function PrCount({ workoutId }) {
  const n = useLiveQuery(async () => (await prsForWorkout(workoutId)).size, [workoutId], 0)
  return n ? <span className="pr-chip">{n} PR</span> : <span />
}

export function WorkoutDetail({ workoutId, onBack }) {
  const w = useLiveQuery(() => db.workouts.get(workoutId), [workoutId])
  const wes = useLiveQuery(() => db.workoutExercises.where('workout_id').equals(workoutId).sortBy('order'), [workoutId], [])
  const sets = useLiveQuery(() => db.sets.where('workout_id').equals(workoutId).toArray(), [workoutId], [])
  const exs = useLiveQuery(() => db.exercises.toArray(), [], [])
  const marks = useLiveQuery(() => prsForWorkout(workoutId), [workoutId], new Map())
  const [edit, setEdit] = useState(null)
  const [confirm, setConfirm] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)
  const exMap = Object.fromEntries(exs.map((e) => [e.id, e]))
  if (!w) return <main className="screen"><button type="button" className="btn ghost small-btn" onClick={onBack}>Back</button></main>

  async function del() {
    await db.transaction('rw', db.workouts, db.workoutExercises, db.sets, async () => {
      await db.sets.where('workout_id').equals(workoutId).delete()
      await db.workoutExercises.where('workout_id').equals(workoutId).delete()
      await db.workouts.delete(workoutId)
    })
    onBack()
  }
  const wu = w.warmup && w.warmup.status === 'done'
    ? `Warm-up: ${w.warmup.minutes} min · ${w.warmup.incline_pct} % · ${Math.round(w.warmup.speed_kmh * 10) / 10} km/h`
    : 'Warm-up: skipped'

  return (
    <main className="screen">
      <header className="w-head">
        <div>
          <h1>{w.name}</h1>
          <p className="muted small">{fmtDay(w.started)} · {new Date(w.started).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · {minutes(w)} min</p>
        </div>
        <button type="button" className="btn ghost small-btn" onClick={onBack}>Back</button>
      </header>
      <p className="muted small">{wu}</p>
      <button type="button" className={w.note ? 'machine-note' : 'link-btn small'} onClick={() => setNoteOpen(true)} aria-label={w.note ? 'Edit workout note' : 'Add workout note'}>
        {w.note ? <><span className="muted small">Note</span><span>{w.note}</span></> : '+ Add a note'}
      </button>
      {noteOpen ? <NoteSheet title="Workout note" value={w.note} placeholder="How did it go?" onSave={(t) => db.workouts.update(w.id, { note: t })} onClose={() => setNoteOpen(false)} /> : null}
      {wes.map((we) => {
        const ss = sets.filter((s) => s.workout_exercise_id === we.id).sort((a, b) => a.set_index - b.set_index)
        if (!ss.length) return null
        return (
          <section key={we.id} className="panel">
            {[...new Set(ss.map((s) => s.exercise_id))].map((id) => exMap[id] ? <ExName key={id} ex={exMap[id]} /> : null)}
            {ss.map((s) => (
              <button type="button" key={s.id} className="detail-set" onClick={() => setEdit(s)}>
                <span className="muted">{s.set_type === 'working' ? s.set_index + 1 : s.set_type[0].toUpperCase()}</span>
                <span>{exMap[s.exercise_id] ? fmtSet(exMap[s.exercise_id], s) : ''}{s.rpe ? ` · RPE ${s.rpe}` : ''}</span>
                <span>{marks.has(s.id) ? <span className="pr-chip">PR · {marks.get(s.id).map((k) => PR_LABEL[k.kind]).join(', ')}</span> : null}</span>
              </button>
            ))}
          </section>
        )
      })}
      <button type="button" className="btn danger full" onClick={() => setConfirm(true)}>Delete workout</button>
      {edit && exMap[edit.exercise_id] ? <EditSet set={edit} ex={exMap[edit.exercise_id]} onClose={() => setEdit(null)} /> : null}
      {confirm ? (
        <Sheet title="Delete this workout?" onClose={() => setConfirm(false)}>
          <p className="muted small">The workout and all its sets are removed. Records are recalculated.</p>
          <button type="button" className="btn danger full" onClick={del}>Delete workout</button>
          <button type="button" className="btn ghost full" onClick={() => setConfirm(false)}>Keep it</button>
        </Sheet>
      ) : null}
    </main>
  )
}
