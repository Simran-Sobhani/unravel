import { useEffect, useRef } from 'react'

export default function Terminal({ output, fileName, error, waiting }) {
  const boxRef = useRef(null)

  // stick to the bottom as new output arrives
  useEffect(() => {
    if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight
  }, [output, error])

  return (
    <section className="panel" aria-label="Terminal">
      <div className="panel-header">
        <span className="panel-title">TERMINAL</span>
        <span className="panel-meta mono">stdout</span>
      </div>
      <div className="terminal" ref={boxRef} aria-live="polite">
        <div className="prompt">$ python {fileName}</div>
        {output ? <div>{output}</div> : !error && (
          <div className="empty">{waiting ? 'Output appears here after you press Run.' : 'Nothing printed yet.'}</div>
        )}
        {error && (
          <div className="error">
            {error.type}{error.line ? ` (line ${error.line})` : ''}: {error.message}
          </div>
        )}
      </div>
    </section>
  )
}
