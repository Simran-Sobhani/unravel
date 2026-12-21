import { useMemo } from 'react'
import { buildCallTree, layoutTree, nodeStatus, runningNodeId, valueText } from '../lib/trace.js'

const NODE_H = 34
const CHAR_W = 7.4 // width of one 12px JetBrains Mono character

/** The recursion / call tree: every function call in the run, coloured by its state at this step. */
export default function CallTree({ steps, index }) {
  const nodes = useMemo(() => buildCallTree(steps), [steps])
  const NODE_W = useMemo(() => {
    const longest = Math.max(0, ...nodes.map((n) => n.label.length + (n.returnValue ? valueText(n.returnValue).length + 2 : 0)))
    return Math.ceil(longest * CHAR_W + 28)
  }, [nodes])
  const layout = useMemo(() => layoutTree(nodes, { nodeWidth: NODE_W, gapX: 12 }), [nodes, NODE_W])
  const hasNesting = nodes.some((n) => n.children.length > 0)
  if (!hasNesting) return null

  const running = runningNodeId(nodes, index)

  return (
    <div className="tree-wrap" style={{ flexBasis: layout.width }}>
      <div className="viz-section-title">function calls</div>
      <div style={{ overflowX: 'auto' }}>
        <div className="tree" style={{ width: layout.width, height: layout.height }}>
          <svg width={layout.width} height={layout.height} style={{ position: 'absolute', inset: 0 }} aria-hidden="true">
            {nodes.filter((n) => n.parent !== null).map((n) => {
              const from = layout.positions[n.parent]
              const to = layout.positions[n.id]
              const status = nodeStatus(n, index, running)
              const active = status === 'running' || status === 'waiting'
              return (
                <line
                  key={n.id}
                  x1={from.x + NODE_W / 2} y1={from.y + NODE_H}
                  x2={to.x + NODE_W / 2} y2={to.y}
                  stroke={status === 'running' ? '#00AEEF' : active ? '#4B5260' : '#30343D'}
                  strokeWidth="2"
                  strokeDasharray={status === 'future' ? '4 4' : undefined}
                />
              )
            })}
          </svg>
          {nodes.map((n) => {
            const pos = layout.positions[n.id]
            const status = nodeStatus(n, index, running)
            return (
              <div
                key={n.id}
                className={`tree-node ${status}`}
                style={{ left: pos.x, top: pos.y, width: NODE_W }}
                title={`${n.label}: ${status}`}
              >
                {n.label}
                {status === 'done' && <span className="ret">→ {valueText(n.returnValue)}</span>}
              </div>
            )
          })}
        </div>
      </div>
      <div className="tree-legend">
        <span><span style={{ color: 'var(--primary)' }}>●</span> running</span>
        <span><span style={{ color: 'var(--warning)' }}>●</span> waiting for a result</span>
        <span><span style={{ color: 'var(--text-muted)' }}>●</span> returned</span>
        <span><span style={{ color: 'var(--text-dim)' }}>◌</span> not called yet</span>
      </div>
    </div>
  )
}
