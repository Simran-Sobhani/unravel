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
  onChange, onRun, onEdit, onOpenFile,
}) {
  const fileInput = useRef(null)
  return (
    <section className="panel panel-grow" aria-label="Code">
      <div className="panel-header">
        <span className="file-tab">
          <FileIcon />
          <span className="folder">{editing ? 'editing /' : `${folder} /`}</span>
          <span>{fileName}</span>
        </span>
        <span className="panel-actions">
          <span className="badge">● Python 3</span>
          {editing ? (
            <>
              <button type="button" className="btn" onClick={() => fileInput.current.click()}>Open file…</button>
              <input
                ref={fileInput}
                type="file"
                accept=".py,.json,text/x-python,application/json"
                className="sr-only"
                tabIndex={-1}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) onOpenFile(file)
                  e.target.value = ''
                }}
              />
              <button type="button" className="btn btn-primary" onClick={onRun} disabled={running} title="⌘/Ctrl + Enter">
                <PlayIcon />{running ? 'Running…' : 'Run'}
              </button>
            </>
          ) : (
            <button type="button" className="btn" onClick={onEdit}>Edit code</button>
          )}
        </span>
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
  const boxRef = useRef(null)

  // keep the running line in the middle of the code box
  useEffect(() => {
    const box = boxRef.current
    const line = currentRef.current
    if (!box || !line) return
    box.scrollTo({
      top: line.offsetTop - box.clientHeight / 2 + line.clientHeight / 2,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    })
  }, [currentLine, errorLine])

  return (
    <div className="code" ref={boxRef}>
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
