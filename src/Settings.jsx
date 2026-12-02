import { useLiveQuery } from 'dexie-react-hooks'
import { db, setSetting } from './db'
import { Stepper } from './ui'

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
  const rows = useLiveQuery(() => db.settings.toArray(), [], [])
  const s = { ...DEFAULTS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) }
  const rest = s.defaultRestSec
  const restText = `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`

  return (
    <main className="screen">
      <header className="w-head">
        <h1>Settings</h1>
        <button type="button" className="btn ghost small-btn" onClick={onBack}>Done</button>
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
    </main>
  )
}
