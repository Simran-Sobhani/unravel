import { useCallback, useEffect, useState } from 'react'
import CodePanel from './components/CodePanel.jsx'
import ExplanationStrip from './components/ExplanationStrip.jsx'
import Header from './components/Header.jsx'
import Terminal from './components/Terminal.jsx'
import VariablesPanel from './components/VariablesPanel.jsx'
import Visualization from './components/Visualization.jsx'
import { usePlayer } from './hooks/usePlayer.js'
import { traceCode } from './lib/api.js'
import { outputUpTo } from './lib/trace.js'

// Example traces are made by runner/build_traces.py (it runs before `npm run dev`).
// Link parameters: ?example=linked_list&step=12
const params = new URLSearchParams(window.location.search)
const START_EXAMPLE = params.get('example')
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

  const run = async () => {
    if (running || !code.trim()) return
    setRunning(true)
    setRunError(null)
    try {
      const data = await traceCode(code)
      showTrace(data, fileName, 'your code')
    } catch (err) {
      setRunError(err.message)
    } finally {
      setRunning(false)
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

  const header = (
    <Header
      examples={examples}
      current={exampleId}
      onPickExample={setExampleId}
      onNewCode={() => startEditing(STARTER_CODE, 'main.py')}
      onOpenFile={openFile}
    />
  )

  const hasSteps = !editing && trace && trace.steps.length > 0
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
            onRun={run}
            onEdit={() => { setEditing(true); setRunError(null) }}
          />
          <Terminal
            output={hasSteps ? outputUpTo(trace.steps, player.index) : ''}
            fileName={fileName}
            error={runError ? { type: 'Unravel', message: runError } : isLast || syntaxError ? trace.error : null}
            waiting={editing || !trace}
          />
        </div>
        <div className="column">
          {hasSteps ? (
            <>
              <VariablesPanel step={step} prevStep={prevStep} />
              <Visualization trace={trace} player={player} />
            </>
          ) : (
            <EmptyState running={running} editing={editing} syntaxError={syntaxError} />
          )}
        </div>
      </main>
      {hasSteps && <ExplanationStrip trace={trace} index={player.index} />}
    </div>
  )
}

function EmptyState({ running, editing, syntaxError }) {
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
      </div>
    </section>
  )
}
