import { useEffect, useRef, useState } from 'react'
import { db, now } from './db'

// Sound: iPhone only plays audio after a tap in the app, so the first "Log set" unlocks it.
let ctx = null
export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)()
    if (ctx.state === 'suspended') ctx.resume()
  } catch { /* no audio available */ }
}
function beep() {
  try {
    if (!ctx) return
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = 880
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.3)
  } catch { /* ignore */ }
}

// Keeps the screen awake while a workout is open (spec: rest timer step 5).
export function useWakeLock() {
  useEffect(() => {
    let lock = null
    let alive = true
    const get = async () => {
      try {
        if (alive && document.visibilityState === 'visible' && navigator.wakeLock) lock = await navigator.wakeLock.request('screen')
      } catch { /* not supported or refused */ }
    }
    get()
    document.addEventListener('visibilitychange', get)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', get)
      if (lock) lock.release().catch(() => {})
    }
  }, [])
}

// Rest timer (F8): the end time is stored on the workout, so it survives closing the app.
export function RestBar({ workout, nextLabel }) {
  const [t, setT] = useState(Date.now())
  const [flash, setFlash] = useState(false)
  const fired = useRef(null)
  const end = workout.rest_ends_at

  useEffect(() => {
    if (!end) return
    const id = setInterval(() => setT(Date.now()), 250)
    return () => clearInterval(id)
  }, [end])

  const left = end ? Math.max(0, Math.ceil((end - t) / 1000)) : null
  useEffect(() => {
    if (end && left === 0 && fired.current !== end) {
      fired.current = end
      // Only alert if it ran out while on screen (not hours later on reopen).
      if (Date.now() - end < 5000) {
        beep()
        setFlash(true)
        setTimeout(() => setFlash(false), 600)
      }
    }
  }, [end, left])

  if (!end) return null
  const shift = (s) => db.workouts.update(workout.id, { rest_ends_at: Math.max(Date.now(), end + s * 1000), updated_at: now() })
  const skip = () => db.workouts.update(workout.id, { rest_ends_at: null, updated_at: now() })
  const mm = Math.floor(left / 60)
  const ss = String(left % 60).padStart(2, '0')
  const done = left === 0

  return (
    <>
      {flash ? <div className="flash" aria-hidden="true" /> : null}
      <div className={'rest-bar' + (done ? ' go' : '')} role="timer" aria-live="polite">
        <span className="rest-time">{done ? `Go: ${nextLabel}` : `Rest ${mm}:${ss}`}</span>
        {!done ? (
          <span className="row-gap">
            <button type="button" className="rest-btn" onClick={() => shift(-15)} aria-label="15 seconds less">−15 s</button>
            <button type="button" className="rest-btn" onClick={() => shift(15)} aria-label="15 seconds more">+15 s</button>
            <button type="button" className="rest-btn" onClick={skip}>Skip</button>
          </span>
        ) : (
          <button type="button" className="rest-btn" onClick={skip}>OK</button>
        )}
      </div>
    </>
  )
}
