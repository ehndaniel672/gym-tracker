import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { fmtNum } from './logic'
import { MUSCLE_ORDER, muscleVolume } from './overload'
import { useNumPad, Sheet } from './ui'
import { Chart, RANGES } from './Progress'

const DAY = 86400000
const r1 = (n) => fmtNum(Math.round(n * 10) / 10)
const NAMES = {
  chest: 'Chest', back: 'Back', shoulders: 'Shoulders', 'rear delts': 'Rear delts', biceps: 'Biceps', triceps: 'Triceps',
  forearms: 'Forearms', abs: 'Abs', obliques: 'Obliques', quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', calves: 'Calves',
}
const fmtShort = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const fmtDate = (d) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const dayId = (d) => { const t = new Date(d); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}` }

// "This week by muscle" card (F15): working sets this week, primary 1, secondary 0.5.
export function MuscleCard({ onOpen }) {
  const v = useLiveQuery(() => muscleVolume(8), [], null)
  if (!v) return null
  const i = v.weeks.length - 1
  const rows = MUSCLE_ORDER.map((m) => [m, v.byMuscle[m][i]]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])
  const max = Math.max(1, ...rows.map((r) => r[1]))
  return (
    <section className="panel">
      <button type="button" className="card-btn" onClick={onOpen} aria-label="This week by muscle, open 8 weeks">
        <span className="setting"><span className="muted small">This week by muscle · sets</span><span className="muted small">8 weeks ›</span></span>
        {!rows.length ? <p className="muted small">No workouts this week yet.</p> : rows.map(([m, n]) => (
          <span key={m} className="vol-row">
            <span className="small">{NAMES[m]}</span>
            <span className="vol-bar"><span style={{ width: `${(n / max) * 100}%` }} /></span>
            <span className="vol-num small">{r1(n)}</span>
          </span>
        ))}
      </button>
    </section>
  )
}

export function MuscleWeeks({ onBack }) {
  const v = useLiveQuery(() => muscleVolume(8), [], null)
  if (!v) return null
  const max = Math.max(1, ...MUSCLE_ORDER.flatMap((m) => v.byMuscle[m]))
  return (
    <main className="screen">
      <header className="w-head">
        <h1>Sets by muscle</h1>
        <button type="button" className="btn ghost small-btn" onClick={onBack}>Back</button>
      </header>
      <section className="panel">
        <span className="muted small">Last 8 weeks, {fmtShort(v.weeks[0])} – this week. A set counts 1 for the main muscles and 0.5 for the helpers.</span>
        {MUSCLE_ORDER.map((m) => {
          const arr = v.byMuscle[m]
          return (
            <div key={m} className="vol-row" aria-label={`${NAMES[m]}: ${arr.map(r1).join(', ')}`}>
              <span className="small">{NAMES[m]}</span>
              <span className="vol-weeks">{arr.map((n, i) => <span key={i} className={(n ? '' : 'zero') + (i === arr.length - 1 ? ' now' : '')} style={{ height: `${Math.max(4, (n / max) * 100)}%` }} />)}</span>
              <span className="vol-num small">{r1(arr[arr.length - 1])}</span>
            </div>
          )
        })}
      </section>
    </main>
  )
}

// Bodyweight row on the Progress tab (F16): latest entry and the change over 4 weeks.
export function BodyweightRow({ onOpen }) {
  const list = useLiveQuery(() => db.bodyMetrics.orderBy('date').toArray(), [], [])
  const last = list[list.length - 1]
  const old = last ? [...list].reverse().find((e) => new Date(e.date) <= new Date(new Date(last.date).getTime() - 27 * DAY)) : null
  const d = last && old ? last.kg - old.kg : null
  return (
    <section className="panel">
      <button type="button" className="list-row" onClick={onOpen}>
        <span className="exname"><span className="ex-hu">Bodyweight</span>
          <span className="ex-en">{last ? `${r1(last.kg)} kg · ${fmtShort(new Date(last.date))}` : 'No entries yet'}</span></span>
        <span className="muted small nowrap">{d != null ? `${d > 0 ? '+' : d < 0 ? '−' : '±'}${r1(Math.abs(d))} kg in 4 weeks` : '›'}</span>
      </button>
    </section>
  )
}

export function Bodyweight({ onBack }) {
  const list = useLiveQuery(() => db.bodyMetrics.orderBy('date').toArray(), [], [])
  const [range, setRange] = useState('3m')
  const [sel, setSel] = useState(null)
  const [edit, setEdit] = useState(null)
  const [pad, openPad] = useNumPad()
  const all = useMemo(() => list.filter((e) => e.kg != null).map((e) => ({ ...e, date: new Date(e.date), v: e.kg })), [list])
  const points = useMemo(() => {
    const days = RANGES.find((r) => r[0] === range)[2]
    const from = days ? Date.now() - days * DAY : 0
    return all.filter((p) => p.date >= from).map((p) => ({ ...p, avg: avgAt(all, p.date) }))
  }, [all, range])
  const cur = all.length ? all[all.length - 1].v : null
  const delta = points.length > 1 ? points[points.length - 1].v - points[0].v : null
  const save = (date, kg) => db.bodyMetrics.put({ id: dayId(date), date: dayId(date), kg: Math.round(kg * 10) / 10 })
  const picked = sel != null ? points[sel] : null

  return (
    <main className="screen">
      <header className="w-head">
        <h1>Bodyweight</h1>
        <button type="button" className="btn ghost small-btn" onClick={onBack}>Back</button>
      </header>
      <section className="panel">
        <div className="big-value">{cur != null ? `${r1(cur)} kg` : '—'}</div>
        {delta != null ? <span className="muted small">{delta > 0 ? '+' : delta < 0 ? '−' : '±'}{r1(Math.abs(delta))} kg in {RANGES.find((r) => r[0] === range)[1].toLowerCase()}</span> : null}
        <Chart points={points} sel={sel} onSel={setSel} avg label="entries" />
        {picked ? <p className="small chart-tip">{fmtDate(picked.date)} · {r1(picked.v)} kg · 7-day average {r1(picked.avg)} kg</p> : null}
        <div className="seg wide-seg" role="group" aria-label="Range">
          {RANGES.map(([k, l]) => <button type="button" key={k} className={range === k ? 'on' : ''} onClick={() => { setRange(k); setSel(null) }}>{l}</button>)}
        </div>
      </section>
      <button type="button" className="btn accent big-btn" onClick={() => openPad('Bodyweight in kg today', cur, (n) => n > 0 && save(new Date(), n))}>Add weight</button>
      <section className="panel">
        <span className="muted small">Entries</span>
        {!all.length ? <p className="muted">No entries yet.</p> : null}
        {[...all].reverse().slice(0, 30).map((e) => (
          <button type="button" key={e.id} className="list-row" onClick={() => setEdit(e)}>
            <span>{fmtDate(e.date)}{e.sample ? <span className="muted small"> · sample</span> : null}</span>
            <span className="nowrap">{r1(e.v)} kg</span>
          </button>
        ))}
      </section>
      {edit ? (
        <Sheet title={fmtDate(edit.date)} onClose={() => setEdit(null)}>
          <div className="row-gap">
            <button type="button" className="btn ghost grow" onClick={() => { const e = edit; setEdit(null); openPad('Bodyweight in kg', e.v, (n) => n > 0 && db.bodyMetrics.update(e.id, { kg: Math.round(n * 10) / 10, sample: false })) }}>Edit</button>
            <button type="button" className="btn ghost grow danger" onClick={() => { db.bodyMetrics.delete(edit.id); setEdit(null) }}>Delete</button>
          </div>
        </Sheet>
      ) : null}
      {pad}
    </main>
  )
}

// Average of the entries in the 7 days up to `d`.
function avgAt(all, d) {
  const xs = all.filter((p) => p.date <= d && p.date > new Date(d.getTime() - 7 * DAY)).map((p) => p.v)
  return xs.reduce((a, b) => a + b, 0) / xs.length
}
