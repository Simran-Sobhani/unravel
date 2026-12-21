import { explainStep } from '../lib/explain.js'
import { BoltIcon } from './Icons.jsx'

export default function ExplanationStrip({ trace, index }) {
  const { parts, isError } = explainStep(trace, index)
  return (
    <footer className={`explain${isError ? ' error' : ''}`} aria-live="polite">
      <BoltIcon />
      <span>
        {parts.map((p, i) => {
          if (p.style === 'strong') return <b key={i}>{p.text}</b>
          if (p.style === 'accent') return <b key={i} style={{ color: 'var(--primary-soft)' }}>{p.text}</b>
          if (p.style === 'soft') return <span key={i} className="soft">{p.text}</span>
          return <span key={i}>{p.text}</span>
        })}
      </span>
      <span className="hint">← → step · Space play</span>
    </footer>
  )
}
