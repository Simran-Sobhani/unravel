import { frameLabel, variableChanges } from '../lib/trace.js'
import Value from './Value.jsx'

export default function VariablesPanel({ step, prevStep }) {
  const frames = step.stack
  return (
    <section className="panel" aria-label="Variables">
      <div className="panel-header">
        <span className="panel-title">VARIABLES</span>
        <span className="panel-meta">
          {frames.length} {frames.length === 1 ? 'frame' : 'frames'} · newest on the right
        </span>
      </div>
      <div className="frames">
        {frames.map((frame, i) => {
          const isActive = i === frames.length - 1
          const changes = variableChanges(step, prevStep, i)
          const status = frame.func === 'global'
            ? (isActive ? 'running' : 'module scope')
            : (isActive ? 'running now' : 'waiting')
          const entries = Object.entries(frame.locals)
          return (
            <div key={i} className={`frame${isActive ? ' active' : ''}`}>
              <div className="frame-name" title={frameLabel(frame)}>{frameLabel(frame)}</div>
              <div className={`frame-status ${isActive ? 'running' : frame.func === 'global' ? '' : 'waiting'}`}>
                {status}
              </div>
              {entries.length === 0 && <div className="empty-note">no variables yet</div>}
              {entries.map(([name, value]) => (
                <div key={name} className="var-row">
                  <span className="var-name">
                    {name}
                    {changes[name] === 'new' && <span className="tag tag-new">new</span>}
                    {changes[name] === 'changed' && <span className="tag tag-changed">changed</span>}
                  </span>
                  <Value value={value} heap={step.heap} />
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </section>
  )
}
