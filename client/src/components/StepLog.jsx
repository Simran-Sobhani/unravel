import { useEffect, useMemo, useRef } from 'react'
import { narrate } from '../lib/explain.js'

const MAX_SHOWN = 300 // keep long runs fast: show only the most recent sentences

const TONE_ICON = { call: '↳', return: '↰', check: '?', loop: '↻', error: '✕', normal: '•' }

/** A running story of the program: one sentence per step, newest at the bottom. Click one to jump there. */
export default function StepLog({ trace, index, onJump }) {
  const listRef = useRef(null)
  const entries = useMemo(() => trace.steps.map((_, i) => narrate(trace, i)), [trace])
  const start = Math.max(0, index - MAX_SHOWN + 1)

  // keep the newest sentence in view
  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [index, trace])

  return (
    <section className="panel log-panel" aria-label="What is happening">
      <div className="panel-header">
        <span className="panel-title">WHAT'S HAPPENING</span>
        <span className="panel-meta">click a line to jump back</span>
      </div>
      <ol className="log" ref={listRef} aria-live="polite">
        {entries.slice(start, index + 1).map((entry, j) => {
          const i = start + j
          const current = i === index
          return (
            <li key={i} className={`log-entry tone-${entry.tone}${current ? ' current' : ''}`}>
              <button type="button" className="log-button" onClick={() => onJump(i)} aria-current={current ? 'step' : undefined}>
                <span className="log-icon" aria-hidden="true">{TONE_ICON[entry.tone]}</span>
                <span className="log-meta">
                  <span className="log-line">L{entry.line}</span>
                </span>
                <span className="log-text">
                  {entry.parts.map((p, k) => (
                    <span key={k} className={p.style ? `t-${p.style}` : undefined}>{p.text}</span>
                  ))}
                </span>
                {entry.where !== 'global' && <span className="log-where">{entry.where}</span>}
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
