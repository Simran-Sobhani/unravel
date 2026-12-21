import CallTree from './CallTree.jsx'
import Controls from './Controls.jsx'
import HeapView from './HeapView.jsx'

export default function Visualization({ trace, player }) {
  const step = trace.steps[player.index]
  const prevStep = trace.steps[player.index - 1]
  return (
    <section className="panel panel-grow" aria-label="Visualization">
      <Controls player={player} />
      <div className="panel-header">
        <span className="panel-title">VISUALIZATION</span>
      </div>
      <div className="viz">
        <HeapView step={step} prevStep={prevStep} />
        <CallTree steps={trace.steps} index={player.index} />
      </div>
    </section>
  )
}
