import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, setSetting } from './db'
import { Stepper, Sheet } from './ui'
import Exercises from './Exercises'
import Routines from './Routines'
import { fillSampleData, sampleCount, removeSampleData } from './sample'
import { exportBackup, exportCsv, parseBackup, restoreBackup, undoRestore, deleteAllWorkouts, workoutCounts } from './backup'

const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

const DEFAULTS = { plateIncrement: 2.5, dumbbellIncrement: 1, defaultRestSec: 120, speedUnit: 'kmh', warmupCard: true }

function Choice({ label, value, options, onPick, fmt }) {
  return (
    <div className="setting">
      <span className="setting-label">{label}</span>
      <div className="seg" role="group" aria-label={label}>
        {options.map((o) => (
          <button type="button" key={String(o)} className={value === o ? 'on' : ''} onClick={() => onPick(o)}>{fmt ? fmt(o) : o}</button>
        ))}
      </div>
    </div>
  )
}

// Settings (F1): saved at once, applied from the next set.
export default function Settings({ onBack }) {
  const [view, setView] = useState('main')
  useEffect(() => { window.scrollTo(0, 0) }, [view])
  if (view === 'exercises') return <Exercises onBack={() => setView('main')} />
  if (view === 'routines') return <Routines onBack={() => setView('main')} />
  return <SettingsMain onBack={onBack} onOpen={setView} />
}

function SettingsMain({ onBack, onOpen }) {
  const rows = useLiveQuery(() => db.settings.toArray(), [], [])
  const counts = useLiveQuery(() => workoutCounts(), [], { workouts: 0, sets: 0 })
  const samples = useLiveQuery(() => sampleCount(), [], 0)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef(null)
  const [sheet, setSheet] = useState(null) // {restore: data} | 'delete' | 'delete2' | {msg}
  const hasCopy = rows.some((r) => r.key === 'restoreSafetyCopy')
  const lastBackup = rows.find((r) => r.key === 'lastBackupAt')?.value

  async function pickFile(e) {
    const file = e.target.files && e.target.files[0]
    e.target.value = ''
    if (!file) return
    const data = parseBackup(await file.text())
    setSheet(data ? { restore: data } : { msg: 'This file is not a Gym Tracker backup. Nothing was changed.' })
  }
  async function doRestore(data) {
    try {
      await restoreBackup(data)
      setSheet({ msg: 'Backup restored.' })
    } catch (err) {
      setSheet({ msg: err.message })
    }
  }
  const s = { ...DEFAULTS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) }
  const rest = s.defaultRestSec
  const restText = `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`

  return (
    <main className="screen with-tabs">
      <header className="w-head">
        <h1>Settings</h1>
      </header>
      <section className="panel">
        <Choice label="Plate step" value={s.plateIncrement} options={[1.25, 2.5, 5]} fmt={(o) => `${o} kg`} onPick={(o) => setSetting('plateIncrement', o)} />
        <Choice label="Dumbbell step" value={s.dumbbellIncrement} options={[1, 2]} fmt={(o) => `${o} kg`} onPick={(o) => setSetting('dumbbellIncrement', o)} />
        <div className="setting">
          <span className="setting-label">Default rest</span>
          <Stepper value={restText} minusLabel="15 seconds less" plusLabel="15 seconds more"
            onMinus={() => setSetting('defaultRestSec', Math.max(60, rest - 15))}
            onPlus={() => setSetting('defaultRestSec', Math.min(300, rest + 15))}
            onTap={() => {}} />
        </div>
        <Choice label="Warm-up speed" value={s.speedUnit} options={['kmh', 'mph']} fmt={(o) => (o === 'kmh' ? 'km/h' : 'mph')} onPick={(o) => setSetting('speedUnit', o)} />
        <Choice label="Warm-up card" value={s.warmupCard} options={[true, false]} fmt={(o) => (o ? 'On' : 'Off')} onPick={(o) => setSetting('warmupCard', o)} />
      </section>
      <p className="muted small">Weights are always kg. Exercises on lb machines show lb in brackets; turn it on from the logging screen.</p>

      <h2 className="section-title">Lists</h2>
      <section className="panel">
        <button type="button" className="list-row" onClick={() => onOpen('exercises')}><span className="ex-hu">Exercises</span><span className="muted">›</span></button>
        <button type="button" className="list-row" onClick={() => onOpen('routines')}><span className="ex-hu">Routines</span><span className="muted">›</span></button>
      </section>

      <h2 className="section-title">Backup</h2>
      <section className="panel">
        <p className={lastBackup ? 'muted small' : 'warn small'}>Last backup: {lastBackup ? fmtDate(lastBackup) : 'Never'}</p>
        <button type="button" className="btn accent full" onClick={exportBackup}>Export backup</button>
        <button type="button" className="btn ghost full" onClick={exportCsv}>Export CSV</button>
        <button type="button" className="btn ghost full" onClick={() => fileRef.current.click()}>Restore from backup</button>
        <input ref={fileRef} type="file" accept=".json,application/json" className="sr" onChange={pickFile} aria-label="Backup file" />
        {hasCopy ? <button type="button" className="btn ghost full" onClick={async () => { await undoRestore(); setSheet({ msg: 'Data from before the restore is back.' }) }}>Undo restore</button> : null}
      </section>

      <h2 className="section-title">Test data</h2>
      <section className="panel">
        <p className="muted small">Sample data fills History, PRs and charts with past workouts that follow your routines, so you can see how long-term charts look. Remove it before logging real workouts: PRs compare against it.</p>
        <div className="seg wide-seg" role="group" aria-label="Fill with sample data">
          {[[3, '3 months'], [12, '1 year'], [24, '2 years']].map(([m, l]) => (
            <button type="button" key={m} disabled={busy} onClick={async () => { setBusy(true); const r = await fillSampleData(m); setBusy(false); setSheet({ msg: `Added ${r.workouts} sample workouts with ${r.sets} sets.` }) }}>{l}</button>
          ))}
        </div>
        {samples ? (
          <button type="button" className="btn ghost full" onClick={async () => { const n = await removeSampleData(); setSheet({ msg: `Removed ${n} sample workouts. Your own workouts are untouched.` }) }}>Remove sample data ({samples} workouts)</button>
        ) : null}
        <p className="muted small">Delete all workouts removes every workout and set, sample or real. Exercises, routines, swaps and settings stay.</p>
        <button type="button" className="btn danger full" disabled={!counts.workouts} onClick={() => setSheet('delete')}>Delete all workouts</button>
      </section>

      {sheet && sheet.restore ? (
        <Sheet title="Restore this backup?" onClose={() => setSheet(null)}>
          <p>Backup from {fmtDate(sheet.restore.exported_at)}: {sheet.restore.counts.exercises} exercises, {sheet.restore.counts.routines} routines, {sheet.restore.counts.workouts} workouts, {sheet.restore.counts.sets} sets.</p>
          <p className="muted small">Everything in the app is replaced. A safety copy of the current data is kept, so you can undo it.</p>
          <button type="button" className="btn accent full" onClick={() => doRestore(sheet.restore)}>Restore</button>
          <button type="button" className="btn ghost full" onClick={() => setSheet(null)}>Cancel</button>
        </Sheet>
      ) : null}
      {sheet === 'delete' ? (
        <Sheet title={`Delete ${counts.workouts} workouts and ${counts.sets} sets?`} onClose={() => setSheet(null)}>
          <p className="muted small">This cannot be undone. Export a backup first if you might want them back.</p>
          <button type="button" className="btn ghost full" onClick={exportBackup}>Export backup first</button>
          <button type="button" className="btn danger full" onClick={() => setSheet('delete2')}>Delete</button>
          <button type="button" className="btn ghost full" onClick={() => setSheet(null)}>Cancel</button>
        </Sheet>
      ) : null}
      {sheet === 'delete2' ? (
        <Sheet title="Are you sure?" onClose={() => setSheet(null)}>
          <p className="muted small">{counts.workouts} workouts and {counts.sets} sets will be deleted for good.</p>
          <button type="button" className="btn danger full" onClick={async () => { await deleteAllWorkouts(); setSheet({ msg: 'All workouts deleted.' }) }}>Yes, delete everything</button>
          <button type="button" className="btn ghost full" onClick={() => setSheet(null)}>Cancel</button>
        </Sheet>
      ) : null}
      {sheet && sheet.msg ? (
        <Sheet title={sheet.msg} onClose={() => setSheet(null)}>
          <button type="button" className="btn accent full" onClick={() => setSheet(null)}>OK</button>
        </Sheet>
      ) : null}
    </main>
  )
}
