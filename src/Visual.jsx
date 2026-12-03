import { useEffect, useRef, useState } from 'react'
import { animFor, pose, PATTERNS } from './anim'

const PERIOD = 2600
const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Looping stick figure (F21). Pauses when off screen or in the background; still with Reduce motion.
export function Figure({ ex, width = 150, height = 104, label = true }) {
  const name = animFor(ex)
  const [ph, setPh] = useState(reduceMotion() ? 1 : 0)
  const ref = useRef(null)
  useEffect(() => {
    if (reduceMotion()) return
    let raf = 0, visible = true, t0 = performance.now()
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(([e]) => { visible = e.isIntersecting }) : null
    if (io && ref.current) io.observe(ref.current)
    const tick = (now) => {
      if (visible && document.visibilityState === 'visible') setPh((1 - Math.cos((2 * Math.PI * ((now - t0) % PERIOD)) / PERIOD)) / 2)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); if (io) io.disconnect() }
  }, [name])
  const f = pose(name, ex, ph)
  return (
    <svg ref={ref} data-pattern={name} width={width} height={height} viewBox="0 0 140 108" role="img" aria-label={label ? `Animation of ${ex ? ex.name_en : 'exercise'}` : undefined} aria-hidden={label ? undefined : true} fill="none" strokeLinecap="round" strokeLinejoin="round">
      {f.ground ? <line x1="0" y1="97" x2="140" y2="97" stroke="#3A3F48" strokeWidth="1.5" /> : null}
      {f.rects.map((r, i) => <rect key={'r' + i} x={r[0]} y={r[1]} width={r[2]} height={r[3]} rx="1.5" fill="#5A606B" />)}
      {f.lines.map((l, i) => <line key={'l' + i} x1={l[0]} y1={l[1]} x2={l[2]} y2={l[3]} stroke="#5A606B" strokeWidth={l[4]} />)}
      {f.cable ? <line x1={f.cable[0]} y1={f.cable[1]} x2={f.cable[2]} y2={f.cable[3]} stroke="#9AA1AC" strokeWidth="1" /> : null}
      {f.legs[1] ? <polyline points={f.legs[1]} stroke="#9AA1AC" strokeWidth="3.2" /> : null}
      {f.arms[1] ? <polyline points={f.arms[1]} stroke="#9AA1AC" strokeWidth="3.2" /> : null}
      <polyline points={f.legs[0]} stroke="#F2F3F5" strokeWidth="3.6" />
      <polyline points={f.trunk} stroke="#F2F3F5" strokeWidth="4.5" />
      <circle cx={f.head[0].toFixed(1)} cy={f.head[1].toFixed(1)} r="6" fill="#0F1115" stroke="#F2F3F5" strokeWidth="3" />
      <polyline points={f.arms[0]} stroke="#F2F3F5" strokeWidth="3.6" />
      {f.hands.map((h, i) => <rect key={'h' + i} x={h[0]} y={h[1]} width={h[2]} height={h[3]} rx="1.5" fill="#C6F432" />)}
    </svg>
  )
}

const NAMES = {
  chest: 'Chest', back: 'Back', shoulders: 'Shoulders', 'rear delts': 'Rear delts', biceps: 'Biceps', triceps: 'Triceps',
  forearms: 'Forearms', abs: 'Abs', obliques: 'Obliques', quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes',
  calves: 'Calves', cardio: 'Cardio',
}

// Muscle map (F22): front and back figure; primary lime, secondary faded lime, the rest grey.
export function MuscleMap({ ex, width = 96, height = 92 }) {
  const p = (ex && ex.muscles_primary) || []
  const s = (ex && ex.muscles_secondary) || []
  const c = (...ms) => {
    if (ms.some((m) => p.includes(m))) return { fill: '#C6F432', fillOpacity: 1 }
    if (ms.some((m) => s.includes(m))) return { fill: '#C6F432', fillOpacity: 0.4 }
    return { fill: '#3A3F48', fillOpacity: 1 }
  }
  const label = p.map((m) => NAMES[m] || m).join(', ')
  return (
    <span className="musclemap">
      <svg width={width} height={height} viewBox="0 0 104 100" role="img" aria-label={`Muscles worked: ${[...p, ...s].map((m) => NAMES[m] || m).join(', ') || 'none set'}`}>
        <circle cx="24" cy="8" r="7" fill="#3A3F48" />
        <rect x="10" y="17" width="28" height="9" rx="4" {...c('shoulders')} />
        <rect x="13" y="27" width="22" height="13" rx="4" {...c('chest')} />
        <rect x="2" y="19" width="7" height="22" rx="3" {...c('biceps')} />
        <rect x="39" y="19" width="7" height="22" rx="3" {...c('biceps')} />
        <rect x="2" y="42" width="7" height="12" rx="3" {...c('forearms')} />
        <rect x="39" y="42" width="7" height="12" rx="3" {...c('forearms')} />
        <rect x="17" y="42" width="14" height="18" rx="4" {...c('abs')} />
        <rect x="13" y="43" width="3" height="15" rx="1.5" {...c('obliques')} />
        <rect x="32" y="43" width="3" height="15" rx="1.5" {...c('obliques')} />
        <rect x="13" y="62" width="10" height="22" rx="4" {...c('quads', 'cardio')} />
        <rect x="25" y="62" width="10" height="22" rx="4" {...c('quads', 'cardio')} />
        <rect x="14" y="86" width="8" height="12" rx="3" fill="#3A3F48" />
        <rect x="26" y="86" width="8" height="12" rx="3" fill="#3A3F48" />
        <circle cx="80" cy="8" r="7" fill="#3A3F48" />
        <rect x="66" y="17" width="28" height="9" rx="4" {...c('rear delts')} />
        <rect x="68" y="27" width="24" height="26" rx="4" {...c('back')} />
        <rect x="58" y="19" width="7" height="22" rx="3" {...c('triceps')} />
        <rect x="95" y="19" width="7" height="22" rx="3" {...c('triceps')} />
        <rect x="69" y="55" width="22" height="9" rx="4" {...c('glutes')} />
        <rect x="69" y="66" width="10" height="18" rx="4" {...c('hamstrings', 'cardio')} />
        <rect x="81" y="66" width="10" height="18" rx="4" {...c('hamstrings', 'cardio')} />
        <rect x="70" y="86" width="8" height="12" rx="3" {...c('calves')} />
        <rect x="82" y="86" width="8" height="12" rx="3" {...c('calves')} />
      </svg>
      <span className="map-label">{label || 'No muscles set'}</span>
    </span>
  )
}

export const PATTERN_NAMES = Object.keys(PATTERNS)
