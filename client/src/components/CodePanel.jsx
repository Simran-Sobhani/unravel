import { useEffect, useMemo, useRef } from 'react'
import { highlightLine } from '../lib/highlight.js'
import CodeEditor from './CodeEditor.jsx'
import { FileIcon, PlayIcon } from './Icons.jsx'

/**
 * Two modes:
 *  - editing:  an editor with a Run button
 *  - watching: the traced code with the running line highlighted, and an Edit button
 */
export default function CodePanel({
  code, fileName, folder, editing, running, currentLine, prevLine, errorLine,
  onChange, onRun, onEdit,
}) {
  return (
    <section className="panel panel-grow" aria-label="Code">
      <div className="panel-header">
        <span className="file-tab">
          <FileIcon />
          <span className="folder">{editing ? 'editing /' : `${folder} /`}</span>
          <span>{fileName}</span>
        </span>
        {editing ? (
          <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span className="panel-meta">⌘/Ctrl + Enter</span>
            <button type="button" className="btn btn-primary" onClick={onRun} disabled={running}>
              <PlayIcon />{running ? 'Running…' : 'Run'}
            </button>
          </span>
        ) : (
          <span style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span className="legend">
              <span><span style={{ color: 'var(--primary)' }}>▶</span> running now</span>
              <span><span style={{ color: 'var(--text-dim)' }}>▷</span> just ran</span>
            </span>
            <button type="button" className="btn" onClick={onEdit}>Edit code</button>
          </span>
        )}
      </div>
      {editing
        ? <CodeEditor value={code} onChange={onChange} onRun={onRun} />
        : <CodeView code={code} currentLine={currentLine} prevLine={prevLine} errorLine={errorLine} />}
    </section>
  )
}

function CodeView({ code, currentLine, prevLine, errorLine }) {
  const lines = useMemo(() => code.replace(/\n$/, '').split('\n').map(highlightLine), [code])
  const currentRef = useRef(null)

  // keep the running line in view for long programs
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'nearest' })
  }, [currentLine, errorLine])

  return (
    <div className="code">
      {lines.map((tokens, i) => {
        const n = i + 1
        const isError = n === errorLine
        const isCurrent = !isError && n === currentLine
        const isPrev = !isCurrent && !isError && n === prevLine
        return (
          <div
            key={n}
            ref={isCurrent || isError ? currentRef : null}
            className={`code-line${isCurrent ? ' current' : ''}${isPrev ? ' prev' : ''}${isError ? ' error-line' : ''}`}
            aria-current={isCurrent ? 'step' : undefined}
          >
            <span className="gutter">{isError ? '✕ ' : isCurrent ? '▶ ' : isPrev ? '▷ ' : ''}{n}</span>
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
  )
}
