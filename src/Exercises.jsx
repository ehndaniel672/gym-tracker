import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, now, uid } from './db'
import { normalize, fmtNum } from './logic'
import { ExName, Sheet, useNumPad } from './ui'
import { PATTERN_LABEL, hasDefaultAnim } from './anim'
import { Figure } from './Visual'

export const MUSCLES = ['chest', 'back', 'shoulders', 'rear delts', 'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'quads', 'hamstrings', 'glutes', 'calves', 'cardio']
const EQUIPMENT = ['barbell', 'dumbbell', 'EZ bar', 'cable', 'machine', 'plate-loaded machine', 'bodyweight', 'treadmill', 'other']

// Exercises (F3): list, search, add, edit, archive. Exercises are never deleted, so history keeps its names.
export default function Exercises({ onBack }) {
  const list = useLiveQuery(() => db.exercises.toArray(), [], [])
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState(null)
  const nq = normalize(q)
  const hits = list
    .filter((e) => !nq || [e.name, e.name_en, e.my_name].some((s) => normalize(s).includes(nq)))
    .sort((a, b) => a.name.localeCompare(b.name, 'hu'))
  const active = hits.filter((e) => !e.archived)
  const archived = hits.filter((e) => e.archived)

  return (
    <main className="screen">
      <header className="w-head">
        <h1>Exercises</h1>
        <button type="button" className="btn ghost small-btn" onClick={onBack}>Back</button>
      </header>
      <label className="search">
        <span className="sr">Search exercises</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: name, English or your own name" />
      </label>
      <button type="button" className="btn accent full" onClick={() => setEditing({})}>+ New exercise</button>
      <div className="scroll">
        {active.map((e) => (
          <button type="button" key={e.id} className="list-row" onClick={() => setEditing(e)}>
            <ExName ex={e} />
            <span className="muted small nowrap">{e.start_kg != null ? `${fmtNum(e.start_kg)} kg` : ''}</span>
          </button>
        ))}
        {archived.length ? <p className="muted small">Archived</p> : null}
        {archived.map((e) => (
          <button type="button" key={e.id} className="list-row dim" onClick={() => setEditing(e)}>
            <ExName ex={e} />
            <span className="muted small">Archived</span>
          </button>
        ))}
      </div>
      {editing ? <ExerciseEditor ex={editing} onClose={() => setEditing(null)} /> : null}
    </main>
  )
}

function ExerciseEditor({ ex, onClose }) {
  const isNew = !ex.id
  const [f, setF] = useState({
    name: ex.name || '', name_en: ex.name_en || '', my_name: ex.my_name || '',
    muscles_primary: ex.muscles_primary || [], muscles_secondary: ex.muscles_secondary || [],
    equipment: ex.equipment || 'machine', per_side: !!ex.per_side, show_lbs: !!ex.show_lbs,
    start_kg: ex.start_kg ?? null, timed: ex.timed || null, anim: ex.anim || (hasDefaultAnim(ex) ? '' : 'stand'),
  })
  const [pad, openPad] = useNumPad()
  const set = (k, v) => setF({ ...f, [k]: v })
  const toggleMuscle = (m) => {
    const p = f.muscles_primary, s = f.muscles_secondary
    // Tap cycles: off → primary → secondary → off
    if (p.includes(m)) setF({ ...f, muscles_primary: p.filter((x) => x !== m), muscles_secondary: [...s, m] })
    else if (s.includes(m)) setF({ ...f, muscles_secondary: s.filter((x) => x !== m) })
    else setF({ ...f, muscles_primary: [...p, m] })
  }
  const valid = f.name.trim() && f.name_en.trim()

  async function save() {
    const rec = { ...ex, ...f, name: f.name.trim(), name_en: f.name_en.trim(), my_name: f.my_name.trim(), edited: true, updated_at: now() }
    if (isNew) Object.assign(rec, { id: 'custom-' + uid(), is_custom: true, archived: 0 })
    await db.exercises.put(rec)
    onClose()
  }
  const archive = async (v) => { await db.exercises.update(ex.id, { archived: v ? 1 : 0, edited: true, updated_at: now() }); onClose() }

  return (
    <Sheet title={isNew ? 'New exercise' : 'Edit exercise'} onClose={onClose}>
      <label className="field"><span>Hungarian name</span><input value={f.name} onChange={(e) => set('name', e.target.value)} /></label>
      <label className="field"><span>English name</span><input value={f.name_en} onChange={(e) => set('name_en', e.target.value)} /></label>
      <label className="field"><span>My own name (for search)</span><input value={f.my_name} onChange={(e) => set('my_name', e.target.value)} /></label>
      <div className="field">
        <span>Muscles <span className="muted small">(tap: main → secondary → off)</span></span>
        <div className="rpe-row">
          {MUSCLES.map((m) => (
            <button type="button" key={m} className={'chip' + (f.muscles_primary.includes(m) ? ' on' : f.muscles_secondary.includes(m) ? ' half' : '')} onClick={() => toggleMuscle(m)}>{m}</button>
          ))}
        </div>
      </div>
      <div className="field">
        <span>Equipment</span>
        <div className="rpe-row">
          {EQUIPMENT.map((q) => (
            <button type="button" key={q} className={'chip' + (f.equipment === q ? ' on' : '')} onClick={() => set('equipment', q)}>{q}</button>
          ))}
        </div>
      </div>
      <div className="field">
        <span>Timed</span>
        <div className="seg" role="group" aria-label="Timed">
          {[[null, 'No'], ['sec', 'Seconds'], ['min', 'Minutes']].map(([v, l]) => (
            <button type="button" key={l} className={f.timed === v ? 'on' : ''} onClick={() => set('timed', v)}>{l}</button>
          ))}
        </div>
      </div>
      <div className="field">
        <span>Animation</span>
        <div className="anim-pick">
          <span className="thumb"><Figure ex={{ ...ex, ...f, anim: f.anim || undefined }} width={52} height={40} label={false} /></span>
          <select value={f.anim} onChange={(ev) => set('anim', ev.target.value)} aria-label="Animation">
            {hasDefaultAnim(ex) ? <option value="">Built-in for this exercise</option> : null}
            {Object.entries(PATTERN_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
      </div>
      <div className="setting">
        <span className="setting-label">Starting weight</span>
        <button type="button" className="btn ghost" onClick={() => openPad('Starting weight (kg)', f.start_kg, (n) => set('start_kg', n))}>
          {f.start_kg != null ? `${fmtNum(f.start_kg)} kg` : 'Add'}
        </button>
      </div>
      <label className="lb-toggle"><input type="checkbox" checked={f.per_side} onChange={(e) => set('per_side', e.target.checked)} />Weight is per side</label>
      <label className="lb-toggle"><input type="checkbox" checked={f.show_lbs} onChange={(e) => set('show_lbs', e.target.checked)} />This machine shows lb</label>
      <button type="button" className="btn accent full" disabled={!valid} onClick={save}>Save</button>
      {!isNew ? (
        <button type="button" className="btn ghost full" onClick={() => archive(!ex.archived)}>{ex.archived ? 'Unarchive' : 'Archive'}</button>
      ) : null}
      {pad}
    </Sheet>
  )
}

export function ExercisePicker({ title, exclude = [], onPick, onClose }) {
  const list = useLiveQuery(() => db.exercises.toArray(), [], [])
  const [q, setQ] = useState('')
  const nq = normalize(q)
  const hits = list
    .filter((e) => !e.archived && !exclude.includes(e.id))
    .filter((e) => !nq || [e.name, e.name_en, e.my_name].some((s) => normalize(s).includes(nq)))
    .sort((a, b) => a.name.localeCompare(b.name, 'hu'))
    .slice(0, 40)
  return (
    <Sheet title={title} onClose={onClose}>
      <label className="search">
        <span className="sr">Search exercises</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: name, English or your own name" />
      </label>
      <div className="scroll">
        {hits.map((e) => (
          <button type="button" key={e.id} className="list-row" onClick={() => onPick(e.id)}><ExName ex={e} /></button>
        ))}
      </div>
    </Sheet>
  )
}
