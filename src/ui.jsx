import { useState } from 'react'

export function Stepper({ value, sub, onMinus, onPlus, onTap, minusLabel, plusLabel, wide }) {
  return (
    <div className={'stepper' + (wide ? ' wide' : '')}>
      <button type="button" className="step-btn" aria-label={minusLabel} onClick={onMinus}>−</button>
      <button type="button" className="step-val" onClick={onTap} aria-label="Type a value">
        <span className="step-main">{value}</span>
        {sub ? <span className="step-sub">{sub}</span> : null}
      </button>
      <button type="button" className="step-btn" aria-label={plusLabel} onClick={onPlus}>+</button>
    </div>
  )
}

export function Sheet({ title, children, onClose }) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        {title ? <h2 className="sheet-title">{title}</h2> : null}
        {children}
      </div>
    </div>
  )
}

// Free-text note editor: machine settings per exercise, or how a workout went.
export function NoteSheet({ title, value, placeholder, onSave, onClose }) {
  const [text, setText] = useState(value || '')
  return (
    <Sheet title={title} onClose={onClose}>
      <textarea className="note-input" rows={4} value={text} placeholder={placeholder} autoFocus
        onChange={(e) => setText(e.target.value)} aria-label={title} maxLength={500} />
      <div className="row-gap">
        <button type="button" className="btn ghost grow" onClick={onClose}>Cancel</button>
        <button type="button" className="btn accent grow" onClick={() => { onSave(text.trim()); onClose() }}>Save</button>
      </div>
    </Sheet>
  )
}

export function ExName({ ex, big }) {
  return (
    <span className="exname">
      <span className={big ? 'ex-hu big' : 'ex-hu'}>{ex.name}</span>
      <span className="ex-en">{ex.name_en}</span>
    </span>
  )
}

// In-app number pad (week 3): replaces the browser pop-up for exact values.
export function useNumPad() {
  const [req, setReq] = useState(null)
  const open = (label, value, onOk) => setReq({ label, value: value == null ? '' : String(value), onOk })
  const pad = req ? <NumPad {...req} onClose={() => setReq(null)} /> : null
  return [pad, open]
}

function NumPad({ label, value, onOk, onClose }) {
  const [text, setText] = useState(value)
  const press = (k) => {
    if (k === '⌫') return setText(text.slice(0, -1))
    if (k === '.' && text.includes('.')) return
    if (text.length >= 6) return
    setText(text === '0' && k !== '.' ? k : text + k)
  }
  const n = Number(text)
  const ok = text !== '' && Number.isFinite(n)
  return (
    <Sheet title={label} onClose={onClose}>
      <div className="pad-display" aria-live="polite">{text || '0'}</div>
      <div className="pad-grid">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'].map((k) => (
          <button type="button" key={k} className="pad-key" onClick={() => press(k)} aria-label={k === '⌫' ? 'Delete' : k}>{k}</button>
        ))}
      </div>
      <div className="row-gap">
        <button type="button" className="btn ghost grow" onClick={onClose}>Cancel</button>
        <button type="button" className="btn accent grow" disabled={!ok} onClick={() => { onOk(n); onClose() }}>OK</button>
      </div>
    </Sheet>
  )
}
