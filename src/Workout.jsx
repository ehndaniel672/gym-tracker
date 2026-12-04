import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, now, setSetting } from './db'
import {
  SET_TYPES, SET_TYPE_LABEL, fmtSet, fmtWeight, fmtNum, kgToLb, kmhToMph, mphToKmh, repsUnit, repsStep,
  weightStep, lastTimeSets, prefill, logSet, finishWorkout, lastWarmup, addExerciseToWorkout, normalize, swapExercise,
  isBodyweight,
} from './logic'
import { Stepper, Sheet, ExName, useNumPad, NoteSheet } from './ui'
import { RestBar, unlockAudio, useWakeLock } from './Rest'
import { prsForExercise, prText, prsForWorkout } from './prs'
import { ExerciseProgress } from './Progress'
import { Figure, MuscleMap } from './Visual'
import { suggestNext } from './overload'

const round2 = (n) => Math.round(n * 100) / 100

export default function Workout({ workoutId, onExit, onMinimize }) {
  const workout = useLiveQuery(() => db.workouts.get(workoutId), [workoutId])
  const wes = useLiveQuery(() => db.workoutExercises.where('workout_id').equals(workoutId).sortBy('order'), [workoutId], [])
  const exList = useLiveQuery(() => db.exercises.toArray(), [], [])
  const allSets = useLiveQuery(() => db.sets.where('workout_id').equals(workoutId).toArray(), [workoutId], [])
  const [sheet, setSheet] = useState(null) // 'list' | 'add' | 'finish' | {edit: set}
  const [warmupOpen, setWarmupOpen] = useState(false)
  const [progressFor, setProgressFor] = useState(null)
  const exMap = useMemo(() => Object.fromEntries(exList.map((e) => [e.id, e])), [exList])
  const warmupSetting = useLiveQuery(() => db.settings.get('warmupCard'), [])
  useWakeLock()

  if (!workout) return <main className="screen"><p className="muted">Loading…</p></main>
  const idx = Math.min(workout.current_index || 0, Math.max(wes.length - 1, 0))
  const we = wes[idx]
  const ex = we && exMap[we.exercise_id]
  const go = (i) => db.workouts.update(workoutId, { current_index: i, updated_at: now() })
  const showWarmup = warmupOpen || (idx === 0 && workout.warmup?.status === 'pending' && warmupSetting?.value !== false)

  async function finish() {
    const marks = await prsForWorkout(workoutId)
    const saved = await finishWorkout(workoutId)
    const mins = Math.max(1, Math.round((Date.now() - new Date(workout.started)) / 60000))
    onExit(saved ? { id: workoutId, text: `${workout.name} done · ${mins} min · ${allSets.length} sets · ${marks.size} PR${marks.size === 1 ? '' : 's'}` } : null)
  }
  function askFinish() {
    const unlogged = wes.some((w) => allSets.filter((s) => s.workout_exercise_id === w.id).length < (w.planned_sets || 0))
    if (unlogged) setSheet('finish')
    else finish()
  }

  if (progressFor) return <ExerciseProgress exerciseId={progressFor} onBack={() => setProgressFor(null)} />
  return (
    <main className="screen workout">
      <header className="w-head">
        <button type="button" className="btn ghost small-btn back-btn" aria-label="Back to menu (workout keeps running)" onClick={onMinimize}>‹</button>
        <div className="grow-title">
          <div className="w-title">{workout.name}</div>
          <div className="muted small">
            {wes.length ? `Exercise ${idx + 1} of ${wes.length}` : 'No exercises yet'} · {allSets.length} {allSets.length === 1 ? 'set' : 'sets'} logged
          </div>
        </div>
        <div className="row-gap">
          <button type="button" className="btn ghost small-btn" aria-label="All exercises" onClick={() => setSheet('list')}>☰</button>
          <button type="button" className="btn ghost small-btn" onClick={askFinish}>Finish</button>
        </div>
      </header>

      {showWarmup ? (
        <WarmupCard workout={workout} onStay={() => setWarmupOpen(true)} onDone={() => setWarmupOpen(false)} />
      ) : null}

      {we && ex ? (
        <ExercisePanel
          key={we.id + ':' + we.exercise_id}
          workout={workout}
          original={we.original_exercise_id ? exMap[we.original_exercise_id] : null}
          exMap={exMap}
          onSwap={() => setSheet('swap')}
          onProgress={() => setProgressFor(we.exercise_id)}
          we={we}
          ex={ex}
          sets={allSets.filter((s) => s.workout_exercise_id === we.id)}
          isLast={idx === wes.length - 1}
          onNext={() => go(idx + 1)}
          onFinish={askFinish}
          onEdit={(s) => setSheet({ edit: s })}
        />
      ) : (
        <div className="panel center">
          <p className="muted">Add the first exercise to start logging.</p>
          <button type="button" className="btn accent full" onClick={() => setSheet('add')}>Add exercise</button>
        </div>
      )}

      {sheet === 'list' ? (
        <Sheet title="Exercises" onClose={() => setSheet(null)}>
          <button type="button" className="list-row" onClick={() => { setWarmupOpen(true); setSheet(null) }}>
            <span className="ex-hu">Warm-up</span>
            <span className="muted small">{warmupSummary(workout.warmup)}</span>
          </button>
          {wes.map((w, i) => {
            const e = exMap[w.exercise_id]
            const n = allSets.filter((s) => s.workout_exercise_id === w.id).length
            return e ? (
              <button type="button" key={w.id} className={'list-row' + (i === idx ? ' current' : '')} onClick={() => { go(i); setSheet(null) }}>
                <ExName ex={e} />
                <span className="muted small">{n}/{w.planned_sets || 0}</span>
              </button>
            ) : null
          })}
          {!workout.routine_id ? (
            <button type="button" className="btn ghost full" onClick={() => setSheet('add')}>+ Add exercise</button>
          ) : null}
        </Sheet>
      ) : null}
      {sheet === 'swap' && we ? (
        <Sheet title={`Swap ${exMap[we.original_exercise_id || we.exercise_id]?.name || ''} for…`} onClose={() => setSheet(null)}>
          <p className="muted small">Remembered for the next {workout.name} workout until you swap back.</p>
          {[we.original_exercise_id || we.exercise_id, ...(we.alternatives || [])].map((id) => {
            const e = exMap[id]
            return e ? (
              <button type="button" key={id} className={'list-row' + (id === we.exercise_id ? ' current' : '')}
                onClick={async () => { await swapExercise(we, workout, id); setSheet(null) }}>
                <ExName ex={e} />
                <span className="muted small nowrap">{e.start_kg != null ? fmtWeight(e, e.start_kg) : ''}</span>
              </button>
            ) : null
          })}
          <button type="button" className="btn ghost full" onClick={() => setSheet('swapSearch')}>Search other exercise</button>
        </Sheet>
      ) : null}
      {sheet === 'swapSearch' && we ? (
        <AddExercise title="Swap for any exercise" exercises={exList} onPick={async (id) => { await swapExercise(we, workout, id); setSheet(null) }} onClose={() => setSheet(null)} />
      ) : null}
      {sheet === 'add' ? (
        <AddExercise exercises={exList} onPick={async (id) => { await addExerciseToWorkout(workoutId, id); setSheet(null) }} onClose={() => setSheet(null)} />
      ) : null}
      {sheet === 'finish' ? (
        <Sheet title="Finish anyway?" onClose={() => setSheet(null)}>
          <p className="muted">Some sets are not logged. Unlogged sets are not saved.</p>
          <button type="button" className="btn accent full" onClick={finish}>Finish workout</button>
          <button type="button" className="btn ghost full" onClick={() => setSheet(null)}>Keep logging</button>
        </Sheet>
      ) : null}
      {sheet && sheet.edit ? (
        <EditSet set={sheet.edit} ex={exMap[sheet.edit.exercise_id]} onClose={() => setSheet(null)} />
      ) : null}
    </main>
  )
}

function PrBanner({ workout }) {
  if (!workout.pr_banner) return null
  return (
    <button type="button" className="pr-banner" onClick={() => db.workouts.update(workout.id, { pr_banner: null })} aria-label="Dismiss PR">
      <span className="pr-tag">New PR</span> {workout.pr_banner.text}
    </button>
  )
}

function warmupSummary(w) {
  if (!w || w.status === 'pending') return 'not filled in'
  if (w.status === 'skipped') return 'skipped'
  return `${w.minutes} min · ${fmtNum(w.incline_pct)} % · ${fmtNum(w.speed_kmh ? Math.round(w.speed_kmh * 10) / 10 : 0)} km/h`
}

function ExercisePanel({ workout, original, exMap, onSwap, onProgress, we, ex: exStored, sets, isLast, onNext, onFinish, onEdit }) {
  const [lbOn, setLbOn] = useState(!!exStored.show_lbs)
  const ex = useMemo(() => ({ ...exStored, show_lbs: lbOn }), [exStored, lbOn])
  const last = useLiveQuery(() => lastTimeSets(ex.id, we.workout_id), [ex.id, we.workout_id])
  const marks = useLiveQuery(() => prsForWorkout(we.workout_id), [we.workout_id], new Map())
  const suggestion = useLiveQuery(() => suggestNext(ex, we, we.workout_id), [ex.id, we.workout_id, we.target_reps], null)
  const logged = useMemo(() => [...sets].sort((a, b) => a.set_index - b.set_index), [sets])
  const loggedIdx = new Set(logged.map((s) => s.set_index))
  const rows = Math.max(we.planned_sets || 0, logged.length ? logged[logged.length - 1].set_index + 1 : 0)
  let current = null
  for (let i = 0; i < rows; i++) if (!loggedIdx.has(i)) { current = i; break }

  return (
    <>
      <section className="panel">
        <div className="ex-head">
          <button type="button" className="name-btn" onClick={onProgress} aria-label={`Progress for ${ex.name}`}><ExName ex={ex} big /></button>
          <span className="head-side">
            <button type="button" className="btn ghost small-btn" onClick={onSwap} aria-label="Swap for an alternative exercise">⇄ Swap</button>
            {we.target_reps ? <span className="muted small nowrap">{we.target_sets} × {String(we.target_reps).replace('-', '–')}</span> : null}
          </span>
        </div>
        {original ? <span className="accent small">Swapped in for {original.name}</span> : null}
        <MachineNote ex={ex} />
        <VisualStrip ex={ex} />
        <div className="set-grid set-head muted small">
          <span>Set</span><span>Last time</span><span>Today</span><span></span>
        </div>
        {Array.from({ length: rows }, (_, i) => {
          const s = logged.find((x) => x.set_index === i)
          const lt = last ? last.find((x) => x.set_index === i) : null
          const removable = !s && i === rows - 1 && i !== current
          return (
            <div key={i} className={'set-grid set-row' + (s ? ' done' : '') + (i === current ? ' current' : '')}>
              <span className="set-n">{s ? (SET_TYPE_LABEL[s.set_type] || i + 1) : i + 1}</span>
              <span className="muted">{last === undefined ? '…' : fmtSet(ex, lt)}</span>
              {s ? (
                <button type="button" className="link-btn" onClick={() => onEdit(s)}>{s.exercise_id !== ex.id && exMap[s.exercise_id] ? `${exMap[s.exercise_id].name}: ` : ''}{fmtSet(exMap[s.exercise_id] || ex, s)} ✓{marks.has(s.id) ? <span className="pr-chip">PR</span> : null}</button>
              ) : (
                <span className="muted">{i === current ? 'now' : ''}</span>
              )}
              {removable ? (
                <button type="button" className="x-btn" aria-label={`Remove set ${i + 1}`} onClick={() => db.workoutExercises.update(we.id, { planned_sets: rows - 1 })}>×</button>
              ) : <span></span>}
            </div>
          )
        })}
        <button type="button" className="link-btn add-set" onClick={() => db.workoutExercises.update(we.id, { planned_sets: rows + 1 })}>+ Set</button>
        {!ex.timed && !isBodyweight(ex) ? (
          <label className="lb-toggle">
            <input type="checkbox" checked={lbOn} onChange={(e) => { setLbOn(e.target.checked); db.exercises.update(ex.id, { show_lbs: e.target.checked }) }} />
            This machine shows lb
          </label>
        ) : null}
        {current != null && last !== undefined ? (
          <Entry key={current} we={we} ex={ex} index={current} last={last} today={logged} suggestion={suggestion}
            restBar={<><PrBanner workout={workout} /><RestBar workout={workout} nextLabel={`set ${current + 1}`} /></>} />
        ) : null}
      </section>
      {current == null ? <><PrBanner workout={workout} /><RestBar workout={workout} nextLabel="next exercise" /></> : null}
      {current == null ? (
        isLast ? (
          <button type="button" className="btn light big-btn" onClick={onFinish}>Finish workout</button>
        ) : (
          <button type="button" className="btn light big-btn" onClick={onNext}>Next exercise →</button>
        )
      ) : null}
    </>
  )
}

function Entry({ we, ex, index, last, today, restBar, suggestion }) {
  const start = prefill(ex, we, index, last, today)
  const [kg, setKg] = useState(start.kg)
  const [reps, setReps] = useState(start.reps)
  const [type, setType] = useState('working')
  const [rpe, setRpe] = useState(null)
  const [showRpe, setShowRpe] = useState(false)
  const [step, setStep] = useState(2.5)
  const [busy, setBusy] = useState(false)
  const [pad, openPad] = useNumPad()
  useEffect(() => { weightStep(ex).then(setStep) }, [ex])

  const perSide = ex.per_side ? ' / side' : ''
  const sub = ex.show_lbs && kg ? `(${fmtNum(kgToLb(kg))} lb)${perSide}` : perSide.trim()
  const canLog = !busy && reps > 0 && (ex.timed || kg != null)
  const cycle = () => setType(SET_TYPES[(SET_TYPES.indexOf(type) + 1) % SET_TYPES.length])

  async function log() {
    setBusy(true)
    unlockAudio()
    const id = await logSet(we, index, { kg: ex.timed ? 0 : kg, reps, set_type: type, rpe })
    // PR check (F12): silent banner, kept on the workout until the next set.
    const m = await prsForExercise(we.exercise_id)
    await db.workouts.update(we.workout_id, { pr_banner: m.has(id) ? { set_id: id, text: prText(m.get(id), ex) } : null })
  }

  return (
    <div className="entry">
      {suggestion ? <Suggestion ex={ex} s={suggestion} used={kg === suggestion.kg && reps === suggestion.reps} onUse={() => { setKg(suggestion.kg); setReps(suggestion.reps) }} /> : null}
      <div className="entry-row">
        <button type="button" className="type-btn" onClick={cycle} aria-label="Change set type">
          {SET_TYPE_LABEL[type] || 'Set ' + (index + 1)}
        </button>
        {!ex.timed ? (
          <Stepper
            wide
            value={kg == null ? 'Add weight' : fmtWeight(ex, kg)}
            sub={sub}
            minusLabel="Less weight"
            plusLabel="More weight"
            onMinus={() => setKg(Math.max(0, round2((kg || 0) - step)))}
            onPlus={() => setKg(round2((kg || 0) + step))}
            onTap={() => openPad('Weight in kg', kg, (n) => setKg(n))}
          />
        ) : null}
        <Stepper
          value={reps}
          sub={repsUnit(ex)}
          minusLabel="Fewer"
          plusLabel="More"
          onMinus={() => setReps(Math.max(1, reps - repsStep(ex)))}
          onPlus={() => setReps(reps + repsStep(ex))}
          onTap={() => openPad(repsUnit(ex), reps, (n) => setReps(Math.round(n)))}
        />
      </div>
      {showRpe ? (
        <div className="rpe-row" role="group" aria-label="RPE">
          {[6, 7, 8, 9, 10].map((n) => (
            <button type="button" key={n} className={'chip' + (rpe === n ? ' on' : '')} onClick={() => setRpe(rpe === n ? null : n)}>{n}</button>
          ))}
        </div>
      ) : (
        <button type="button" className="link-btn" onClick={() => setShowRpe(true)}>RPE</button>
      )}
      {restBar}
      <button type="button" className="btn accent big-btn" disabled={!canLog} onClick={log}>
        Log set {index + 1}{kg != null && !ex.timed ? ` · ${fmtWeight(ex, kg)} × ${reps}` : ex.timed ? ` · ${reps} ${repsUnit(ex)}` : ''}
      </button>
      {pad}
    </div>
  )
}

export function EditSet({ set, ex, onClose }) {
  const [pad, openPad] = useNumPad()
  const [kg, setKg] = useState(set.kg)
  const [reps, setReps] = useState(set.reps)
  const [type, setType] = useState(set.set_type)
  const [rpe, setRpe] = useState(set.rpe)
  const [step, setStep] = useState(2.5)
  useEffect(() => { weightStep(ex).then(setStep) }, [ex])
  async function save() {
    await db.sets.update(set.id, { kg, reps, set_type: type, rpe, updated_at: now() })
    onClose()
  }
  async function del() {
    await db.sets.delete(set.id)
    onClose()
  }
  return (
    <Sheet title={`Edit set ${set.set_index + 1}`} onClose={onClose}>
      <ExName ex={ex} />
      <div className="entry-row">
        {!ex.timed ? (
          <Stepper wide value={fmtWeight(ex, kg)} minusLabel="Less weight" plusLabel="More weight"
            onMinus={() => setKg(Math.max(0, round2(kg - step)))} onPlus={() => setKg(round2(kg + step))}
            onTap={() => openPad('Weight in kg', kg, (n) => setKg(n))} />
        ) : null}
        <Stepper value={reps} sub={repsUnit(ex)} minusLabel="Fewer" plusLabel="More"
          onMinus={() => setReps(Math.max(1, reps - repsStep(ex)))} onPlus={() => setReps(reps + repsStep(ex))}
          onTap={() => openPad(repsUnit(ex), reps, (n) => setReps(Math.round(n)))} />
      </div>
      <div className="rpe-row" role="group" aria-label="Set type">
        {SET_TYPES.map((t) => (
          <button type="button" key={t} className={'chip' + (type === t ? ' on' : '')} onClick={() => setType(t)}>{t}</button>
        ))}
      </div>
      <div className="rpe-row" role="group" aria-label="RPE">
        {[6, 7, 8, 9, 10].map((n) => (
          <button type="button" key={n} className={'chip' + (rpe === n ? ' on' : '')} onClick={() => setRpe(rpe === n ? null : n)}>RPE {n}</button>
        ))}
      </div>
      <button type="button" className="btn accent full" onClick={save}>Save</button>
      <button type="button" className="btn danger full" onClick={del}>Delete set</button>
      {pad}
    </Sheet>
  )
}

function WarmupCard({ workout, onStay, onDone }) {
  const unit = useLiveQuery(() => db.settings.get('speedUnit'), [])?.value || 'kmh'
  const w = workout.warmup || { status: 'pending' }
  const save = (patch) => db.workouts.update(workout.id, { warmup: { ...w, ...patch }, updated_at: now() })
  const [pad, openPad] = useNumPad()

  async function did() {
    const prev = await lastWarmup(workout.id)
    onStay()
    await save({ status: 'done', minutes: prev.minutes, incline_pct: prev.incline_pct, speed_kmh: prev.speed_kmh })
  }
  if (w.status !== 'done') {
    return (
      <section className="panel warm">
        <div className="ex-head">
          <span className="exname"><span className="ex-hu">Warm-up</span><span className="ex-en">Incline treadmill walk</span></span>
        </div>
        <div className="row-gap">
          <button type="button" className="btn accent grow" onClick={did}>I did it</button>
          <button type="button" className="btn ghost grow" onClick={() => { save({ status: 'skipped' }); onDone() }}>Skip</button>
        </div>
      </section>
    )
  }
  const speedShown = unit === 'mph' ? kmhToMph(w.speed_kmh) : Math.round(w.speed_kmh * 10) / 10
  const setSpeed = (v) => save({ speed_kmh: unit === 'mph' ? mphToKmh(v) : v })
  return (
    <section className="panel warm">
      <div className="ex-head">
        <span className="exname"><span className="ex-hu">Warm-up</span><span className="ex-en">Incline treadmill walk</span></span>
        <button type="button" className="link-btn" onClick={() => { save({ status: 'skipped' }); onDone() }}>Skip</button>
      </div>
      <div className="warm-grid">
        <Stepper value={w.minutes} sub="min" minusLabel="Fewer minutes" plusLabel="More minutes"
          onMinus={() => save({ minutes: Math.max(1, w.minutes - 1) })} onPlus={() => save({ minutes: w.minutes + 1 })}
          onTap={() => openPad('Minutes', w.minutes, (n) => save({ minutes: Math.round(n) }))} />
        <Stepper value={`${fmtNum(w.incline_pct)} %`} sub="incline" minusLabel="Less incline" plusLabel="More incline"
          onMinus={() => save({ incline_pct: Math.max(0, round2(w.incline_pct - 0.5)) })} onPlus={() => save({ incline_pct: round2(w.incline_pct + 0.5) })}
          onTap={() => openPad('Incline %', w.incline_pct, (n) => save({ incline_pct: n }))} />
        <Stepper value={fmtNum(speedShown)} sub={unit === 'mph' ? 'mph' : 'km/h'} minusLabel="Slower" plusLabel="Faster"
          onMinus={() => setSpeed(Math.max(0, round2(speedShown - 0.1)))} onPlus={() => setSpeed(round2(speedShown + 0.1))}
          onTap={() => openPad(unit === 'mph' ? 'Speed (mph)' : 'Speed (km/h)', speedShown, (n) => setSpeed(n))} />
      </div>
      <div className="row-gap">
        <div className="seg" role="group" aria-label="Speed unit">
          <button type="button" className={unit === 'kmh' ? 'on' : ''} onClick={() => setSetting('speedUnit', 'kmh')}>km/h</button>
          <button type="button" className={unit === 'mph' ? 'on' : ''} onClick={() => setSetting('speedUnit', 'mph')}>mph</button>
        </div>
        <button type="button" className="btn ghost grow" onClick={onDone}>Done</button>
      </div>
      {pad}
    </section>
  )
}

function AddExercise({ exercises, onPick, onClose, title }) {
  const [q, setQ] = useState('')
  const nq = normalize(q)
  const hits = exercises
    .filter((e) => !e.archived)
    .filter((e) => !nq || [e.name, e.name_en, e.my_name].some((s) => normalize(s).includes(nq)))
    .sort((a, b) => a.name.localeCompare(b.name, 'hu'))
    .slice(0, 30)
  return (
    <Sheet title={title || 'Add exercise'} onClose={onClose}>
      <label className="search">
        <span className="sr">Search exercises</span>
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: name, English or your own name" />
      </label>
      <div className="scroll">
        {hits.map((e) => (
          <button type="button" key={e.id} className="list-row" onClick={() => onPick(e.id)}>
            <ExName ex={e} />
          </button>
        ))}
        {!hits.length ? <p className="muted">No match.</p> : null}
      </div>
    </Sheet>
  )
}

// Animation + muscle map strip (F21, F22); tapping it hides it for every exercise.
function VisualStrip({ ex }) {
  const setting = useLiveQuery(() => db.settings.get('showAnimation'), [])
  const show = setting === undefined || setting?.value !== false
  if (!show) {
    return <button type="button" className="link-btn" onClick={() => setSetting('showAnimation', true)}>Show animation</button>
  }
  return (
    <button type="button" className="visual-strip" onClick={() => setSetting('showAnimation', false)} aria-label="Hide animation">
      <span className="vs-anim"><Figure ex={ex} width={150} height={104} /></span>
      <span className="vs-map"><MuscleMap ex={ex} /></span>
    </button>
  )
}

const SUGGEST_WHY = { up: 'top of the range last time', rep: 'one more rep', same: 'same as last time', down: 'missed the range twice, a bit lighter' }

// Overload suggestion (F17): shown only; "Use" puts it into the entry.
function Suggestion({ ex, s, used, onUse }) {
  return (
    <div className="suggest">
      <span className="suggest-text">
        <strong>Next: {fmtSet(ex, s)}</strong>
        <span className="muted small"> · {SUGGEST_WHY[s.kind]} ({s.lastText})</span>
      </span>
      <button type="button" className="btn ghost small-btn" onClick={onUse} disabled={used} aria-label="Use suggestion">{used ? 'Using' : 'Use'}</button>
    </div>
  )
}

// Machine settings note (gym trial, 4 Dec): one per exercise, kept until changed.
function MachineNote({ ex }) {
  const [open, setOpen] = useState(false)
  const note = ex.machine_note || ''
  return (
    <>
      <button type="button" className={note ? 'machine-note' : 'link-btn small'} onClick={() => setOpen(true)} aria-label={note ? `Machine settings: ${note}, edit` : 'Add machine settings'}>
        {note ? <><span className="muted small">Machine settings</span><span>{note}</span></> : '+ Machine settings'}
      </button>
      {open ? <NoteSheet title="Machine settings" value={note} placeholder="e.g. seat 4, back pad 3, handles middle"
        onSave={(t) => db.exercises.update(ex.id, { machine_note: t, updated_at: new Date().toISOString() })} onClose={() => setOpen(false)} /> : null}
    </>
  )
}
