import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'

const clock = (sec) => {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = String(sec % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

// Floating "island" while a workout runs in the background of the app (F25).
export default function LiveBar({ workoutId, onOpen }) {
  const w = useLiveQuery(() => db.workouts.get(workoutId), [workoutId])
  const info = useLiveQuery(async () => {
    const wes = await db.workoutExercises.where('workout_id').equals(workoutId).sortBy('order')
    const i = Math.min(w?.current_index || 0, Math.max(wes.length - 1, 0))
    const ex = wes[i] ? await db.exercises.get(wes[i].exercise_id) : null
    return { n: wes.length, i, name: ex ? ex.name : '' }
  }, [workoutId, w?.current_index], { n: 0, i: 0, name: '' })
  const [t, setT] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setT(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  if (!w || w.ended) return null
  const elapsed = Math.max(0, Math.floor((t - new Date(w.started)) / 1000))
  const rest = w.rest_ends_at ? Math.max(0, Math.ceil((w.rest_ends_at - t) / 1000)) : null

  return (
    <button type="button" className="live-bar" onClick={onOpen} aria-label={`Back to ${w.name} workout`}>
      <span className="live-dot" aria-hidden="true" />
      <span className="live-main">
        <span><strong>{w.name}</strong> · <span className="live-time">{clock(elapsed)}</span></span>
        <span className="live-sub">{info.n ? `${info.i + 1}/${info.n} · ${info.name}` : 'No exercises yet'}</span>
      </span>
      {rest != null ? <span className={'live-rest' + (rest === 0 ? ' go' : '')}>{rest === 0 ? 'Go' : clock(rest)}</span> : null}
    </button>
  )
}
