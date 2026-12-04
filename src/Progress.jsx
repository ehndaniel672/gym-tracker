import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { fmtNum, fmtSet, kgToLb, normalize } from './logic'
import { PR_LABEL, prsForExercise } from './prs'
import { sessionsFor, metricValue, progressOverview } from './progress'
import { ExName } from './ui'
import { WorkoutDetail } from './History'
import { MuscleCard, MuscleWeeks, BodyweightRow, Bodyweight } from './Body'

const DAY = 86400000
export const RANGES = [['1m', '1 month', 31], ['3m', '3 months', 92], ['1y', '1 year', 366], ['all', 'All', null]]
const fmtDate = (d) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const fmtShort = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const r1 = (n) => fmtNum(Math.round(n * 10) / 10)

// Progress tab (F13): logged exercises, biggest gains, then one exercise's chart.
export default function Progress() {
  const [open, setOpen] = useState(null)
  const [workout, setWorkout] = useState(null)
  const [view, setView] = useState(null)
  useEffect(() => { window.scrollTo(0, 0) }, [open, workout, view])
  const [q, setQ] = useState('')
  const exs = useLiveQuery(() => db.exercises.toArray(), [], [])
  const data = useLiveQuery(() => progressOverview(), [], {})

  if (workout) return <WorkoutDetail workoutId={workout} onBack={() => setWorkout(null)} />
  if (view === 'muscles') return <MuscleWeeks onBack={() => setView(null)} />
  if (view === 'bodyweight') return <Bodyweight onBack={() => setView(null)} />
  if (open) return <ExerciseProgress exerciseId={open} onBack={() => setOpen(null)} openWorkout={setWorkout} />
  const nq = normalize(q)
  const logged = exs.filter((e) => data[e.id]).sort((a, b) => (data[a.id].last < data[b.id].last ? 1 : -1))
  const shown = nq ? exs.filter((e) => [e.name, e.name_en, e.my_name].some((s) => normalize(s).includes(nq))) : logged
  const gains = logged.filter((e) => data[e.id].change > 0).sort((a, b) => data[b.id].change - data[a.id].change).slice(0, 3)

  return (
    <main className="screen with-tabs">
      <header className="page-head"><h1>Progress</h1></header>
      <MuscleCard onOpen={() => setView('muscles')} />
      <BodyweightRow onOpen={() => setView('bodyweight')} />
      {gains.length ? (
        <section className="panel">
          <span className="muted small">Biggest gains · last 4 weeks</span>
          {gains.map((e) => (
            <button type="button" key={e.id} className="list-row" onClick={() => setOpen(e.id)}>
              <ExName ex={e} />
              <span className="accent nowrap">+{r1(data[e.id].change)} kg</span>
            </button>
          ))}
        </section>
      ) : null}
      <label className="search">
        <span className="sr">Search exercises</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search exercises" />
      </label>
      <section className="scroll">
        {!shown.length ? <p className="muted">{nq ? 'No match.' : 'Log a workout to see progress here.'}</p> : null}
        {shown.map((e) => {
          const d = data[e.id]
          return (
            <button type="button" key={e.id} className="list-row" onClick={() => setOpen(e.id)}>
              <span className="exname">
                <span className="ex-hu">{e.name}</span>
                <span className="ex-en">{e.name_en} · {d ? `last ${fmtShort(new Date(d.last))}` : 'No sessions yet'}</span>
              </span>
              {d && d.change != null ? (
                <span className={(d.change > 0 ? 'accent' : 'muted') + ' nowrap'}>{d.change > 0 ? '+' : d.change < 0 ? '−' : '±'}{r1(Math.abs(d.change))} kg</span>
              ) : <span />}
            </button>
          )
        })}
      </section>
    </main>
  )
}

export function ExerciseProgress({ exerciseId, onBack, openWorkout }) {
  const res = useLiveQuery(() => sessionsFor(exerciseId), [exerciseId])
  const marks = useLiveQuery(() => prsForExercise(exerciseId), [exerciseId], new Map())
  const [metric, setMetric] = useState('e1rm')
  const [range, setRange] = useState('3m')
  const [sel, setSel] = useState(null)
  const ex = res?.ex
  const special = ex && ex.timed ? 'longest' : ex && ex.equipment === 'bodyweight' ? 'reps' : null
  const m = special || metric

  const points = useMemo(() => {
    if (!res) return []
    const days = RANGES.find((r) => r[0] === range)[2]
    const from = days ? Date.now() - days * DAY : 0
    return res.sessions.filter((s) => s.date >= from).map((s) => ({ ...s, v: metricValue(s, m) })).filter((p) => p.v != null)
  }, [res, range, m])

  if (!res || !ex) return <main className="screen"><button type="button" className="btn ghost small-btn" onClick={onBack}>Back</button></main>
  const side = ex.per_side && (m === 'e1rm' || m === 'top') ? ' / side' : ''
  const unit = m === 'longest' ? (ex.timed === 'min' ? ' min' : ' sec') : m === 'reps' ? ' reps' : ' kg'
  const cur = points.length ? points[points.length - 1].v : null
  const delta = points.length > 1 ? points[points.length - 1].v - points[0].v : null
  const rangeLabel = RANGES.find((r) => r[0] === range)[1]
  const all = res.sessions
  const records = recordsOf(all, marks, ex)
  const picked = sel != null ? points[sel] : null

  return (
    <main className="screen">
      <header className="w-head">
        <ExName ex={ex} big />
        <button type="button" className="btn ghost small-btn" onClick={onBack}>Back</button>
      </header>
      <section className="panel">
        {!special ? (
          <div className="seg wide-seg" role="group" aria-label="Metric">
            {[['e1rm', 'Est. 1RM'], ['top', 'Top set'], ['volume', 'Volume']].map(([k, l]) => (
              <button type="button" key={k} className={metric === k ? 'on' : ''} onClick={() => { setMetric(k); setSel(null) }}>{l}</button>
            ))}
          </div>
        ) : <span className="muted small">{special === 'longest' ? 'Longest time' : 'Most reps'}</span>}
        <div className="big-value">
          {cur != null ? `${r1(cur)}${unit}${side}` : '—'}
          {cur != null && ex.show_lbs && unit === ' kg' ? <span className="muted small"> ({r1(kgToLb(cur))} lb)</span> : null}
        </div>
        {delta != null ? (
          <span className={delta > 0 ? 'accent small' : 'muted small'}>{delta > 0 ? '+' : delta < 0 ? '−' : '±'}{r1(Math.abs(delta))}{unit} in {rangeLabel.toLowerCase()}</span>
        ) : null}
        {m === 'e1rm' && !points.length && all.length ? <p className="muted small">No sets in the 1–12 rep range.</p> : null}
        <Chart points={points} sel={sel} onSel={setSel} />
        {points.length === 1 ? <p className="muted small">Log another session to see a trend.</p> : null}
        {picked ? (
          <p className="small chart-tip">
            {fmtDate(picked.date)} · {m === 'top' || m === 'e1rm' ? fmtSet(ex, picked.top) : `${r1(picked.v)}${unit}`}{picked.record ? ' · PR' : ''}
          </p>
        ) : null}
        <div className="seg wide-seg" role="group" aria-label="Range">
          {RANGES.map(([k, l]) => (
            <button type="button" key={k} className={range === k ? 'on' : ''} onClick={() => { setRange(k); setSel(null) }}>{l}</button>
          ))}
        </div>
      </section>

      {records.length ? (
        <section className="panel">
          <span className="muted small">Records</span>
          {records.map((r) => (
            <div key={r.label} className="setting"><span>{r.label}</span><span className="nowrap">{r.value} <span className="muted small">· {fmtShort(r.date)}</span></span></div>
          ))}
        </section>
      ) : null}

      <section className="panel">
        <span className="muted small">Recent sessions</span>
        {[...all].reverse().slice(0, 5).map((s) => (
          <button type="button" key={s.workout.id} className="list-row" onClick={() => openWorkout && openWorkout(s.workout.id)}>
            <span className="exname"><span className="ex-hu">{fmtDate(s.date)}</span><span className="ex-en">{s.sets.map((x) => fmtSet(ex, x)).join(' · ')}</span></span>
            {s.record ? <span className="pr-chip">PR</span> : <span />}
          </button>
        ))}
        {!all.length ? <p className="muted">No sessions yet.</p> : null}
      </section>
    </main>
  )
}

function recordsOf(sessions, marks, ex) {
  if (!sessions.length) return []
  const pick = (f) => sessions.reduce((b, s) => (f(s) != null && (b == null || f(s) > f(b)) ? s : b), null)
  const side = ex.per_side ? ' / side' : ''
  if (ex.timed) {
    const b = pick((s) => s.best)
    return [{ label: PR_LABEL.longest, value: `${b.best} ${ex.timed === 'min' ? 'min' : 'sec'}`, date: b.date }]
  }
  const out = []
  const h = pick((s) => (s.top ? s.top.kg : null))
  if (h) out.push({ label: PR_LABEL.heaviest, value: `${r1(h.top.kg)} kg${side}`, date: h.date })
  const e = pick((s) => s.e1rm)
  if (e) out.push({ label: PR_LABEL.e1rm, value: `${r1(e.e1rm)} kg${side}`, date: e.date })
  const v = pick((s) => s.volume)
  if (v) out.push({ label: PR_LABEL.volume, value: `${Math.round(v.volume).toLocaleString('en-GB')} kg`, date: v.date })
  return out
}

export function Chart({ points, sel, onSel, avg = false, label = 'sessions' }) {
  const W = 340, H = 170, L = 38, R = 10, T = 12, B = 24
  if (!points.length) return <div className="chart-empty muted small">No data in this range.</div>
  const vs = points.map((p) => p.v)
  let lo = Math.min(...vs), hi = Math.max(...vs)
  if (hi - lo < 1) { lo -= 1; hi += 1 }
  const pad = (hi - lo) * 0.12
  lo = Math.max(0, lo - pad); hi += pad
  const t0 = points[0].date.getTime(), t1 = points[points.length - 1].date.getTime()
  const X = (p) => (t1 === t0 ? L + (W - L - R) / 2 : L + ((p.date.getTime() - t0) / (t1 - t0)) * (W - L - R))
  const Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B)
  const ticks = [lo, (lo + hi) / 2, hi]
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${X(p).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={`Chart with ${points.length} ${label}`}>
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={L} x2={W - R} y1={Y(t)} y2={Y(t)} stroke="#2C3038" />
          <text x={L - 6} y={Y(t) + 4} textAnchor="end" fontSize="10" fill="#9AA1AC">{hi - lo < 10 ? fmtNum(Math.round(t * 10) / 10) : Math.round(t)}</text>
        </g>
      ))}
      <text x={L} y={H - 6} fontSize="10" fill="#9AA1AC">{fmtShort(points[0].date)}</text>
      <text x={W - R} y={H - 6} fontSize="10" fill="#9AA1AC" textAnchor="end">{fmtShort(points[points.length - 1].date)}</text>
      {avg ? <path d={points.map((p, i) => `${i ? 'L' : 'M'}${X(p).toFixed(1)},${Y(p.avg).toFixed(1)}`).join(' ')} fill="none" stroke="#C6F432" strokeWidth="2.5" strokeLinejoin="round" className="avg-line" /> : null}
      <path d={path} fill="none" stroke={avg ? '#5A606B' : '#C6F432'} strokeWidth={avg ? 1.2 : 2.5} strokeLinejoin="round" />
      {points.map((p, i) => (
        <g key={i} onClick={() => onSel(i === sel ? null : i)} style={{ cursor: 'pointer' }}>
          <circle cx={X(p)} cy={Y(p.v)} r={points.length > 60 ? 4 : 14} fill="transparent" />
          <circle cx={X(p)} cy={Y(p.v)} r={p.record ? 6 : points.length > 60 ? 1.6 : points.length > 25 ? 2.5 : 3.5} fill={i === sel ? '#F2F3F5' : '#C6F432'} stroke="#0F1115" strokeWidth="1.5" className={p.record ? 'rec-pt' : 'pt'} />
        </g>
      ))}
    </svg>
  )
}
