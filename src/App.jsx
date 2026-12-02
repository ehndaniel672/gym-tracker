import { useEffect, useState } from 'react'
import { db, syncSeed, requestPersistence } from './db'
import Start from './Start'
import Workout from './Workout'

const sameDay = (iso) => new Date(iso).toDateString() === new Date().toDateString()

export default function App() {
  const [ready, setReady] = useState(false)
  const [workoutId, setWorkoutId] = useState(null)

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
  return workoutId ? (
    <Workout workoutId={workoutId} onExit={() => setWorkoutId(null)} />
  ) : (
    <Start onOpen={setWorkoutId} />
  )
}
