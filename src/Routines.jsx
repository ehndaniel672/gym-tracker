import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, now, uid, getSetting, setSetting } from './db'
import { restSeconds } from './logic'
import { ExName, Sheet, Stepper } from './ui'
import { ExercisePicker } from './Exercises'

const DAYS = [null, 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const fmtRest = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

// Routines (F4): create, edit, reorder with arrows, delete.
export default function Routines({ onBack }) {
  const routines = useLiveQuery(() => db.routines.orderBy('order').toArray(), [], [])
  const exList = useLiveQuery(() => db.exercises.toArray(), [], [])
  const exMap = Object.fromEntries(exList.map((e) => [e.id, e]))
  const [editing, setEditing] = useState(null)

  if (editing) return <RoutineEditor routine={editing} exMap={exMap} onClose={() => setEditing(null)} />
  return (
    <main className="screen">
      <header className="w-head">
        <h1>Routines</h1>
        <button type="button" className="btn ghost small-btn" onClick={onBack}>Back</button>
      </header>
      <div className="scroll">
        {routines.map((r) => (
          <button type="button" key={r.id} className="list-row" onClick={() => setEditing(r)}>
            <span className="exname"><span className="ex-hu">{r.name}</span><span className="ex-en">{r.weekday || 'Any day'} · {r.exercises.length} exercises</span></span>
          </button>
        ))}
      </div>
      <button type="button" className="btn accent full" onClick={() => setEditing({ name: '', weekday: null, exercises: [] })}>+ New routine</button>
    </main>
  )
}

function RoutineEditor({ routine, exMap, onClose }) {
  const isNew = !routine.id
  const [name, setName] = useState(routine.name)
  const [weekday, setWeekday] = useState(routine.weekday || null)
  const [items, setItems] = useState(routine.exercises.map((x) => ({ ...x, alternatives: x.alternatives || [] })))
  const [sheet, setSheet] = useState(null) // 'add' | {item: i} | 'delete'

  const move = (i, d) => {
    const j = i + d
    if (j < 0 || j >= items.length) return
    const n = [...items]
    ;[n[i], n[j]] = [n[j], n[i]]
    setItems(n)
  }
  const update = (i, patch) => setItems(items.map((x, k) => (k === i ? { ...x, ...patch } : x)))

  async function save() {
    const rec = { ...routine, name: name.trim(), weekday, exercises: items, edited: true, updated_at: now() }
    if (isNew) {
      const all = await db.routines.toArray()
      Object.assign(rec, { id: uid(), order: all.reduce((m, r) => Math.max(m, r.order ?? 0), -1) + 1, swaps: {} })
    }
    await db.routines.put(rec)
    onClose()
  }
  async function remove() {
    await db.routines.delete(routine.id)
    if (routine.seed_name) {
      const del = (await getSetting('deletedSeedRoutines')) || []
      await setSetting('deletedSeedRoutines', [...del, routine.seed_name])
    }
    onClose()
  }

  return (
    <main className="screen">
      <header className="w-head">
        <h1>{isNew ? 'New routine' : 'Edit routine'}</h1>
        <button type="button" className="btn ghost small-btn" onClick={onClose}>Cancel</button>
      </header>
      <label className="field"><span>Name</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Arms" /></label>
      <div className="field">
        <span>Day</span>
        <div className="rpe-row">
          {DAYS.map((d) => (
            <button type="button" key={d || 'any'} className={'chip' + (weekday === d ? ' on' : '')} onClick={() => setWeekday(d)}>{d ? d.slice(0, 3) : 'Any day'}</button>
          ))}
        </div>
      </div>
      <div className="scroll">
        {items.map((x, i) => {
          const e = exMap[x.exercise]
          return (
            <div key={i + x.exercise} className="list-row routine-row">
              <button type="button" className="grow-btn" onClick={() => setSheet({ item: i })}>
                {e ? <ExName ex={e} /> : <span className="muted">Unknown exercise</span>}
                <span className="muted small">{x.sets} × {String(x.reps || '').replace('-', '–')} · rest {fmtRest(restSeconds(x.rest, 120))}{e && e.archived ? ' · Archived' : ''}</span>
              </button>
              <span className="arrows">
                <button type="button" className="x-btn" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button type="button" className="x-btn" aria-label="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button type="button" className="x-btn" aria-label="Remove" onClick={() => setItems(items.filter((_, k) => k !== i))}>×</button>
              </span>
            </div>
          )
        })}
      </div>
      <button type="button" className="btn ghost full" onClick={() => setSheet('add')}>+ Add exercise</button>
      <button type="button" className="btn accent full" disabled={!name.trim()} onClick={save}>Save routine</button>
      {!isNew ? <button type="button" className="btn danger full" onClick={() => setSheet('delete')}>Delete routine</button> : null}

      {sheet === 'add' ? (
        <ExercisePicker title="Add exercise" onClose={() => setSheet(null)}
          onPick={(id) => { setItems([...items, { exercise: id, sets: 2, reps: '8-10', rest: '2:00', alternatives: [] }]); setSheet(null) }} />
      ) : null}
      {sheet && sheet.item != null ? (
        <ItemEditor item={items[sheet.item]} exMap={exMap} onChange={(p) => update(sheet.item, p)} onClose={() => setSheet(null)} />
      ) : null}
      {sheet === 'delete' ? (
        <Sheet title={`Delete ${routine.name}?`} onClose={() => setSheet(null)}>
          <p className="muted">Past workouts of this routine keep their name and sets.</p>
          <button type="button" className="btn danger full" onClick={remove}>Delete routine</button>
          <button type="button" className="btn ghost full" onClick={() => setSheet(null)}>Keep it</button>
        </Sheet>
      ) : null}
    </main>
  )
}

function ItemEditor({ item, exMap, onChange, onClose }) {
  const [picking, setPicking] = useState(false)
  const rest = restSeconds(item.rest, 120)
  const e = exMap[item.exercise]
  if (picking) {
    return (
      <ExercisePicker title="Add alternative" exclude={[item.exercise, ...item.alternatives]} onClose={() => setPicking(false)}
        onPick={(id) => { onChange({ alternatives: [...item.alternatives, id] }); setPicking(false) }} />
    )
  }
  return (
    <Sheet title={e ? e.name : 'Exercise'} onClose={onClose}>
      <div className="setting">
        <span className="setting-label">Working sets</span>
        <Stepper value={item.sets} minusLabel="Fewer sets" plusLabel="More sets" onTap={() => {}}
          onMinus={() => onChange({ sets: Math.max(1, item.sets - 1) })} onPlus={() => onChange({ sets: item.sets + 1 })} />
      </div>
      <label className="field"><span>Rep range</span><input value={item.reps || ''} onChange={(ev) => onChange({ reps: ev.target.value })} placeholder="e.g. 8-10" /></label>
      <div className="setting">
        <span className="setting-label">Rest</span>
        <Stepper value={fmtRest(rest)} minusLabel="15 seconds less" plusLabel="15 seconds more" onTap={() => {}}
          onMinus={() => onChange({ rest: fmtRest(Math.max(15, rest - 15)) })} onPlus={() => onChange({ rest: fmtRest(rest + 15) })} />
      </div>
      <div className="field">
        <span>Alternatives</span>
        {item.alternatives.map((a) => (
          <div key={a} className="list-row">
            {exMap[a] ? <ExName ex={exMap[a]} /> : <span className="muted">Unknown</span>}
            <button type="button" className="x-btn" aria-label="Remove alternative" onClick={() => onChange({ alternatives: item.alternatives.filter((x) => x !== a) })}>×</button>
          </div>
        ))}
        <button type="button" className="btn ghost full" onClick={() => setPicking(true)}>+ Add alternative</button>
      </div>
      <button type="button" className="btn accent full" onClick={onClose}>Done</button>
    </Sheet>
  )
}

export const newId = uid
