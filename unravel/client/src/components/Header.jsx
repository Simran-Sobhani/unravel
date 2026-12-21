import { useRef } from 'react'

export default function Header({ examples, current, onPickExample, onOpenFile }) {
  const fileInput = useRef(null)

  return (
    <header className="header">
      <div className="brand">
        <div className="brand-logo" aria-hidden="true">U</div>
        <span className="brand-name">UNRAVEL</span>
        <span className="brand-tagline">See your code think</span>
      </div>
      <span className="badge">● Python 3</span>
      <div className="spacer" />

      <label className="panel-meta" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        Example
        <select className="select" value={current} onChange={(e) => onPickExample(e.target.value)}>
          {examples.map((ex) => (
            <option key={ex.id} value={ex.id}>{ex.name}</option>
          ))}
          {!examples.some((ex) => ex.id === current) && <option value={current}>{current}</option>}
        </select>
      </label>

      {/* Until the API exists (Phase 3), you can open any trace JSON made by tracer.py */}
      <button type="button" className="btn" onClick={() => fileInput.current.click()}>
        Open trace…
      </button>
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onOpenFile(file)
          e.target.value = ''
        }}
      />
    </header>
  )
}
