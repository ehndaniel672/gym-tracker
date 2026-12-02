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

export function ExName({ ex, big }) {
  return (
    <span className="exname">
      <span className={big ? 'ex-hu big' : 'ex-hu'}>{ex.name}</span>
      <span className="ex-en">{ex.name_en}</span>
    </span>
  )
}

// Asks for an exact number with the numeric keypad; returns null when cancelled or invalid.
export function askNumber(label, current) {
  const raw = window.prompt(label, current == null ? '' : String(current))
  if (raw == null) return null
  const n = Number(String(raw).replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? n : null
}
