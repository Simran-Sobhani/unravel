import { useEffect, useMemo, useRef } from 'react'
import { highlightLine } from '../lib/highlight.js'
import { FileIcon } from './Icons.jsx'

export default function CodePanel({ code, fileName, currentLine, prevLine }) {
  const lines = useMemo(() => code.replace(/\n$/, '').split('\n').map(highlightLine), [code])
  const currentRef = useRef(null)

  // keep the running line in view for long programs
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'nearest' })
  }, [currentLine])

  return (
    <section className="panel panel-grow" aria-label="Code">
      <div className="panel-header">
        <span className="file-tab">
          <FileIcon />
          <span className="folder">examples /</span>
          <span>{fileName}</span>
        </span>
        <span className="legend">
          <span><span style={{ color: 'var(--primary)' }}>▶</span> running now</span>
          <span><span style={{ color: 'var(--text-dim)' }}>▷</span> just ran</span>
        </span>
      </div>
      <div className="code">
        {lines.map((tokens, i) => {
          const n = i + 1
          const isCurrent = n === currentLine
          const isPrev = !isCurrent && n === prevLine
          return (
            <div
              key={n}
              ref={isCurrent ? currentRef : null}
              className={`code-line${isCurrent ? ' current' : ''}${isPrev ? ' prev' : ''}`}
              aria-current={isCurrent ? 'step' : undefined}
            >
              <span className="gutter">{isCurrent ? '▶ ' : isPrev ? '▷ ' : ''}{n}</span>
              <span className="code-text">
                {tokens.map((t, j) => (
                  <span key={j} className={t.type === 'plain' ? undefined : `tok-${t.type}`}>{t.text}</span>
                ))}
                {tokens.length === 0 && ' '}
              </span>
            </div>
          )
        })}
      </div>
    </section>
  )
}
