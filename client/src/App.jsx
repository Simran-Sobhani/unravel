import { useCallback, useEffect, useState } from 'react'
import CodePanel from './components/CodePanel.jsx'
import StepLog from './components/StepLog.jsx'
import Header from './components/Header.jsx'
import Terminal from './components/Terminal.jsx'
import Visualization from './components/Visualization.jsx'
import { usePlayer } from './hooks/usePlayer.js'
import { traceCode } from './lib/api.js'
import { decodeCode, download, shareUrl } from './lib/share.js'
import { outputUpTo } from './lib/trace.js'

// Example traces are made by runner/build_traces.py (it runs before `npm run dev`).
// Link parameters: ?example=linked_list&step=12, or a share link: ?code=<encoded>&step=12
const params = new URLSearchParams(window.location.search)
const START_EXAMPLE = params.get('example')
const START_CODE = params.get('code') ? decodeCode(params.get('code')) : null
const START_STEP = Number(params.get('step')) || 1

const STARTER_CODE = `# Write some Python, then press Run
nums = [3, 1, 2]
total = 0
for n in nums:
    total += n
print("total:", total)
`

export default function App() {
  const [examples, setExamples] = useState([])
  const [exampleId, setExampleId] = useState('')
  const [fileName, setFileName] = useState('main.py')
  const [folder, setFolder] = useState('examples')
  const [code, setCode] = useState('')
  const [trace, setTrace] = useState(null)
  const [editing, setEditing] = useState(false)
  const [running, setRunning] = useState(false)
  const [runError, setRunError] = useState(null)
  const [shareStatus, setShareStatus] = useState(null)
  const player = usePlayer(trace?.steps.length ?? 0)

  const showTrace = useCallback((data, name, from = 'examples') => {
    setFolder(from)
    setTrace(data)
    setCode(data.code)
    setFileName(name)
    setEditing(false)
    setRunError(null)
  }, [])

  const startEditing = useCallback((newCode, name) => {
    setTrace(null)
    setCode(newCode)
    setFileName(name)
    setEditing(true)
    setRunError(null)
    setExampleId('')
  }, [])

  // load the list of examples, then the first (or linked) one
  useEffect(() => {
    fetch('/traces/index.json')
      .then((res) => (res.ok ? res.json() : []))
      .then((list) => {
        setExamples(list)
        if (START_CODE) return // a share link: its code is run below instead
        const start = list.find((ex) => ex.id === START_EXAMPLE) ?? list[0]
        if (start) setExampleId(start.id)
        else startEditing(STARTER_CODE, 'main.py')
      })
      .catch(() => startEditing(STARTER_CODE, 'main.py'))
  }, [startEditing])

  // load the chosen example's trace
  useEffect(() => {
    const example = examples.find((ex) => ex.id === exampleId)
    if (!example) return
    fetch(`/traces/${example.id}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`Could not load ${example.file}`)
        return res.json()
      })
      .then((data) => showTrace(data, example.file))
      .catch((err) => setRunError(err.message))
  }, [exampleId, examples, showTrace])

  // jump to ?step= once, after the first trace loads
  const [startApplied, setStartApplied] = useState(false)
  useEffect(() => {
    if (trace && !startApplied) {
      player.goTo(START_STEP - 1)
      setStartApplied(true)
    }
  }, [trace, startApplied, player])

  const run = async (codeToRun = code, name = fileName) => {
    if (running || !codeToRun.trim()) return
    setRunning(true)
    setRunError(null)
    try {
      const data = await traceCode(codeToRun)
      showTrace(data, name, 'your code')
    } catch (err) {
      setRunError(err.message)
    } finally {
      setRunning(false)
    }
  }

  // opened from a share link: show the shared code and run it straight away
  useEffect(() => {
    if (!START_CODE) return
    startEditing(START_CODE, 'shared.py')
    run(START_CODE, 'shared.py')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const share = async () => {
    if (!code.trim()) return
    const url = shareUrl(code, hasSteps ? player.index + 1 : 1)
    try {
      await navigator.clipboard.writeText(url)
      setShareStatus('copied')
      setTimeout(() => setShareStatus(null), 2000)
    } catch {
      window.prompt('Copy this link to share your code:', url)
    }
  }

  const openFile = async (file) => {
    const text = await file.text()
    if (file.name.endsWith('.json')) {
      try {
        const data = JSON.parse(text)
        if (!Array.isArray(data.steps)) throw new Error()
        setExampleId('')
        showTrace(data, file.name.replace(/\.json$/, '.py'), 'opened trace')
      } catch {
        setRunError(`${file.name} is not a trace made by tracer.py`)
      }
    } else {
      startEditing(text, file.name)
    }
  }

  const hasSteps = !editing && trace && trace.steps.length > 0

  const header = (
    <Header
      onNewCode={() => startEditing(STARTER_CODE, 'main.py')}
      onExportCode={() => download(fileName.endsWith('.py') ? fileName : `${fileName}.py`, code, 'text/x-python')}
      onExportTrace={() => download(fileName.replace(/\.py$/, '') + '.trace.json', JSON.stringify(trace), 'application/json')}
      canExportTrace={Boolean(trace)}
      onShare={share}
      shareStatus={shareStatus}
    />
  )
  const step = hasSteps ? trace.steps[player.index] : null
  const prevStep = hasSteps ? trace.steps[player.index - 1] : null
  const isLast = hasSteps && player.index === player.last

  // a syntax error means there are no steps: show the error on the code instead
  const syntaxError = !editing && trace && trace.steps.length === 0 ? trace.error : null

  return (
    <div className="app">
      {header}
      <main className="main">
        <div className="column">
          <CodePanel
            code={code}
            fileName={fileName}
            folder={folder}
            editing={editing}
            running={running}
            currentLine={step?.line}
            prevLine={prevStep?.line}
            errorLine={syntaxError?.line ?? (isLast ? trace.error?.line : null)}
            onChange={setCode}
            onRun={() => run()}
            onOpenFile={openFile}
            onEdit={() => { setEditing(true); setRunError(null) }}
          />
          <div className="column-bottom">
            {hasSteps ? (
              <StepLog trace={trace} index={player.index} onJump={player.goTo} />
            ) : (
              <section className="panel log-panel" aria-label="What is happening">
                <div className="panel-header"><span className="panel-title">WHAT'S HAPPENING</span></div>
                <p className="log-empty">Every line gets explained here as your code runs, including why each <code>if</code> went the way it did.</p>
              </section>
            )}
            <Terminal
              output={hasSteps ? outputUpTo(trace.steps, player.index) : ''}
              fileName={fileName}
              error={runError ? { type: 'Unravel', message: runError } : isLast || syntaxError ? trace.error : null}
              waiting={editing || !trace}
            />
          </div>
        </div>
        <div className="column">
          {hasSteps ? (
            <Visualization trace={trace} player={player} />
          ) : (
            <EmptyState
              running={running}
              editing={editing}
              syntaxError={syntaxError}
              examples={examples}
              onPickExample={setExampleId}
            />
          )}
        </div>
      </main>
    </div>
  )
}

function EmptyState({ running, editing, syntaxError, examples, onPickExample }) {
  let title = 'Press Run to see your code think'
  let detail = 'Variables, data structures and function calls will appear here, step by step.'
  if (running) {
    title = 'Running your code…'
    detail = 'It runs in a sandbox, then every step comes back to play here.'
  } else if (syntaxError) {
    title = 'Python could not read this code'
    detail = `${syntaxError.type} on line ${syntaxError.line}: ${syntaxError.message}. Click Edit code to fix it.`
  } else if (!editing) {
    title = 'Loading…'
    detail = ''
  }
  return (
    <section className={`panel panel-grow empty-state${syntaxError ? ' has-error' : ''}`} aria-live="polite">
      <div className="empty-state-inner">
        {running && <div className="spinner" aria-hidden="true" />}
        <h2>{title}</h2>
        {detail && <p>{detail}</p>}
        {editing && !running && examples.length > 0 && (
          <div className="examples">
            <div className="examples-title">or try an example</div>
            <div className="examples-list">
              {examples.map((ex) => (
                <button key={ex.id} type="button" className="btn example-chip" onClick={() => onPickExample(ex.id)}>
                  {ex.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
