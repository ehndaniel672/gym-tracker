import { useEffect, useState } from 'react'
import { db, syncSeed, requestPersistence } from './db'
import Start from './Start'
import Workout from './Workout'
import Settings from './Settings'
import History from './History'
import Progress from './Progress'
import { Sheet } from './ui'
import LiveBar from './LiveBar'

const sameDay = (iso) => new Date(iso).toDateString() === new Date().toDateString()
const TABS = [['start', 'Workout'], ['history', 'History'], ['progress', 'Progress'], ['settings', 'Settings']]

export default function App() {
  const [ready, setReady] = useState(false)
  const [workoutId, setWorkoutId] = useState(null)
  const [tab, setTab] = useState('start')
  const [summary, setSummary] = useState(null)
  const [minimized, setMinimized] = useState(false)
  const open = (id) => { setWorkoutId(id); setMinimized(false) }
  // Every screen change starts at the top, so a long page's scroll never carries over (found 3 Dec).
  useEffect(() => { window.scrollTo(0, 0) }, [tab, workoutId, minimized])

  useEffect(() => {
    ;(async () => {
      await syncSeed()
      requestPersistence()
      // Reopening the app mid-workout goes straight back to the logging screen (spec: edge cases).
      const open = await db.workouts.filter((w) => !w.ended).first()
      if (open && sameDay(open.started)) setWorkoutId(open.id)
      setReady(true)
    })()
  }, [])

  if (!ready) return <main className="screen"><p className="muted">Loading…</p></main>
  if (workoutId && !minimized) {
    return (
      <Workout workoutId={workoutId} onMinimize={() => setMinimized(true)}
        onExit={(s) => { setWorkoutId(null); setMinimized(false); setTab('start'); setSummary(s || null) }} />
    )
  }
  return (
    <div className="tabbed">
      {workoutId ? <LiveBar workoutId={workoutId} onOpen={() => setMinimized(false)} /> : null}
      {tab === 'start' ? <Start onOpen={open} /> : null}
      {tab === 'history' ? <History onContinue={open} /> : null}
      {tab === 'progress' ? <Progress /> : null}
      {tab === 'settings' ? <Settings onBack={() => setTab('start')} /> : null}
      <nav className="tabbar" aria-label="Main">
        {TABS.map(([k, label]) => (
          <button type="button" key={k} className={tab === k ? 'on' : ''} aria-current={tab === k ? 'page' : undefined} onClick={() => setTab(k)}>{label}</button>
        ))}
      </nav>
      {summary ? (
        <Sheet title={summary.text} onClose={() => setSummary(null)}>
          <WorkoutNoteField workoutId={summary.id} />
          <button type="button" className="btn accent full" onClick={() => setSummary(null)}>OK</button>
        </Sheet>
      ) : null}
    </div>
  )
}

// Workout note on the finish summary: saved as you type, editable later in History.
function WorkoutNoteField({ workoutId }) {
  const [text, setText] = useState('')
  return (
    <textarea className="note-input" rows={3} value={text} maxLength={500} aria-label="Workout note"
      placeholder="How did it go? (optional)"
      onChange={(e) => { setText(e.target.value); db.workouts.update(workoutId, { note: e.target.value.trim() }) }} />
  )
}
