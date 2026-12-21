import { useLayoutEffect, useMemo, useRef } from 'react'
import { highlightLine } from '../lib/highlight.js'

// A lightweight code editor: a transparent <textarea> sits exactly on top of
// syntax-highlighted text. You type into the textarea; you see the colours underneath.
export default function CodeEditor({ value, onChange, onRun }) {
  const textRef = useRef(null)
  const layerRef = useRef(null)
  const gutterRef = useRef(null)
  const pendingCursor = useRef(null) // where to put the cursor after our own edits

  // place the cursor right after React updates the text, before the next keystroke
  useLayoutEffect(() => {
    if (pendingCursor.current !== null && textRef.current) {
      textRef.current.selectionStart = textRef.current.selectionEnd = pendingCursor.current
      pendingCursor.current = null
    }
  }, [value])

  const lines = useMemo(() => value.split('\n').map(highlightLine), [value])

  // keep the coloured layer and line numbers scrolled with the textarea
  const syncScroll = () => {
    const { scrollTop, scrollLeft } = textRef.current
    layerRef.current.scrollTop = scrollTop
    layerRef.current.scrollLeft = scrollLeft
    gutterRef.current.scrollTop = scrollTop
  }

  const replaceSelection = (text, cursorOffset = text.length) => {
    const el = textRef.current
    const { selectionStart: start, selectionEnd: end } = el
    pendingCursor.current = start + cursorOffset
    onChange(value.slice(0, start) + text + value.slice(end))
  }

  const onKeyDown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      onRun()
    } else if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault()
      replaceSelection('    ')
    } else if (e.key === 'Enter') {
      // keep the current indentation, and indent one more level after a ':'
      const el = textRef.current
      const before = value.slice(0, el.selectionStart)
      const currentLine = before.slice(before.lastIndexOf('\n') + 1)
      let indent = currentLine.match(/^\s*/)[0]
      if (currentLine.trimEnd().endsWith(':')) indent += '    '
      e.preventDefault()
      replaceSelection('\n' + indent)
    }
  }

  return (
    <div className="editor">
      <div className="editor-gutter" ref={gutterRef} aria-hidden="true">
        {lines.map((_, i) => <div key={i}>{i + 1}</div>)}
      </div>
      <div className="editor-body">
        <pre className="editor-layer" ref={layerRef} aria-hidden="true">
          {lines.map((tokens, i) => (
            <div key={i}>
              {tokens.map((t, j) => (
                <span key={j} className={t.type === 'plain' ? undefined : `tok-${t.type}`}>{t.text}</span>
              ))}
              {'\n'}
            </div>
          ))}
        </pre>
        <textarea
          ref={textRef}
          className="editor-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          onScroll={syncScroll}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          aria-label="Python code"
        />
      </div>
    </div>
  )
}
