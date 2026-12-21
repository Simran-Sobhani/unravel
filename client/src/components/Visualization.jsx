import { useMemo } from 'react'
import { buildCallTree } from '../lib/trace.js'
import CallTree from './CallTree.jsx'
import Controls from './Controls.jsx'
import MemoryView from './MemoryView.jsx'

/** Right-hand side: playback controls, the memory view, and (for nested calls) the call tree. */
export default function Visualization({ trace, player }) {
  const step = trace.steps[player.index]
  const prevStep = trace.steps[player.index - 1]
  const hasCalls = useMemo(() => buildCallTree(trace.steps).length > 0, [trace.steps])

  return (
    <>
      <section className="panel memory-panel" aria-label="Memory">
        <Controls player={player} />
        <div className="panel-header">
          <span className="panel-title">MEMORY</span>
          <span className="legend">
            <span><span style={{ color: 'var(--primary)' }}>→</span> from the running function</span>
            <span><span style={{ color: 'var(--yellow-tag, #FBBF24)' }}>■</span> changed this step</span>
          </span>
        </div>
        <MemoryView step={step} prevStep={prevStep} />
      </section>

      <section className="panel calls-panel" aria-label="Function calls">
        <div className="panel-header">
          <span className="panel-title">FUNCTION CALLS</span>
          <span className="panel-meta">follows the running call</span>
        </div>
        {hasCalls
          ? <CallTree steps={trace.steps} index={player.index} />
          : <p className="log-empty">This program doesn't call any of its own functions.</p>}
      </section>
    </>
  )
}
