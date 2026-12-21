import { useEffect, useState } from 'react'
import CodePanel from './components/CodePanel.jsx'
import ExplanationStrip from './components/ExplanationStrip.jsx'
import Header from './components/Header.jsx'
import Terminal from './components/Terminal.jsx'
import VariablesPanel from './components/VariablesPanel.jsx'
import Visualization from './components/Visualization.jsx'
import { usePlayer } from './hooks/usePlayer.js'
import { outputUpTo } from './lib/trace.js'

// Traces are made by runner/build_traces.py (it runs before `npm run dev`).
// It traces every program in runner/examples/ and lists them in public/traces/index.json.

// Optional link parameters: ?example=linked_list&step=12
const params = new URLSearchParams(window.location.search)
const START_EXAMPLE = params.get('example')
const START_STEP = Number(params.get('step')) || 1

export default function App() {
  const [examples, setExamples] = useState([])
  const [exampleId, setExampleId] = useState(null)
  const [trace, setTrace] = useState(null)
  const [fileName, setFileName] = useState('')
  const [loadError, setLoadError] = useState(null)
  const player = usePlayer(trace?.steps.length ?? 0)

  // load the list of example programs once
  useEffect(() => {
    fetch('/traces/index.json')
      .then((res) => {
        if (!res.ok) throw new Error('No traces found. Run: python3 runner/build_traces.py')
        return res.json()
      })
      .then((list) => {
        setExamples(list)
        const start = list.find((ex) => ex.id === START_EXAMPLE) ?? list[0]
        if (start) setExampleId(start.id)
        else setLoadError('No example programs yet. Add a .py file to runner/examples/')
      })
      .catch((err) => setLoadError(err.message))
  }, [])

  // load the chosen example's trace
  useEffect(() => {
    const example = examples.find((ex) => ex.id === exampleId)
    if (!example) return
    setLoadError(null)
    fetch(`/traces/${example.id}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`Could not load ${example.id}.json`)
        return res.json()
      })
      .then((data) => { setTrace(data); setFileName(example.file) })
      .catch((err) => setLoadError(err.message))
  }, [exampleId, examples])

  // jump to ?step= once, after the first trace loads
  const [startApplied, setStartApplied] = useState(false)
  useEffect(() => {
    if (trace && !startApplied) {
      player.goTo(START_STEP - 1)
      setStartApplied(true)
    }
  }, [trace, startApplied, player])

  const openFile = async (file) => {
    try {
      const data = JSON.parse(await file.text())
      if (!Array.isArray(data.steps) || typeof data.code !== 'string') throw new Error('Not a tracer.py trace')
      setTrace(data)
      setFileName(file.name.replace(/\.json$/, '.py'))
      setExampleId(file.name)
      setLoadError(null)
    } catch (err) {
      setLoadError(`Could not open ${file.name}: ${err.message}`)
    }
  }

  const header = <Header examples={examples} current={exampleId ?? ''} onPickExample={setExampleId} onOpenFile={openFile} />

  if (loadError) return <div className="app">{header}<p className="loading">{loadError}</p></div>
  if (!trace) return <div className="app">{header}<p className="loading">Loading trace…</p></div>
  if (trace.steps.length === 0) {
    return (
      <div className="app">
        {header}
        <main className="main">
          <div className="column">
            <CodePanel code={trace.code} fileName={fileName} currentLine={trace.error?.line} />
            <Terminal output="" fileName={fileName} error={trace.error} />
          </div>
        </main>
      </div>
    )
  }

  const step = trace.steps[player.index]
  const prevStep = trace.steps[player.index - 1]
  const isLast = player.index === player.last

  return (
    <div className="app">
      {header}
      <main className="main">
        <div className="column">
          <CodePanel code={trace.code} fileName={fileName} currentLine={step.line} prevLine={prevStep?.line} />
          <Terminal
            output={outputUpTo(trace.steps, player.index)}
            fileName={fileName}
            error={isLast ? trace.error : null}
          />
        </div>
        <div className="column">
          <VariablesPanel step={step} prevStep={prevStep} />
          <Visualization trace={trace} player={player} />
        </div>
      </main>
      <ExplanationStrip trace={trace} index={player.index} />
    </div>
  )
}
