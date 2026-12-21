import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { valueText, variableChanges } from '../lib/trace.js'

// Python Tutor-style memory view:
//   left  = frames (one box per active function call, global at the top)
//   right = objects (lists, dicts, instances…)
//   arrows from every reference to the object it points to.

const HIDDEN_TYPES = new Set(['function', 'class', 'module'])

/** Objects reachable from the frames, in the order they are first referenced. */
function reachableObjects(step) {
  const order = []
  const seen = new Set()
  const visit = (value) => {
    if (!value || value.kind !== 'ref' || seen.has(value.id)) return
    const obj = step.heap[value.id]
    if (!obj || HIDDEN_TYPES.has(obj.type)) return
    seen.add(value.id)
    order.push(value.id)
    for (const child of childValues(obj)) visit(child)
  }
  for (const frame of step.stack) Object.values(frame.locals).forEach(visit)
  return order
}

function childValues(obj) {
  if (obj.items) return obj.items
  if (obj.entries) return obj.entries.flat()
  if (obj.attrs) return Object.values(obj.attrs)
  return []
}

export default function MemoryView({ step, prevStep }) {
  const canvasRef = useRef(null)
  const [arrows, setArrows] = useState({ paths: [], width: 0, height: 0 })
  const objectIds = useMemo(() => reachableObjects(step), [step])

  // Measure where every reference dot and object box is, then draw curved arrows between them.
  const measure = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const base = canvas.getBoundingClientRect()
    const paths = []
    canvas.querySelectorAll('[data-ref]').forEach((dot) => {
      const target = canvas.querySelector(`[data-obj="${dot.dataset.ref}"]`)
      if (!target) return
      const a = dot.getBoundingClientRect()
      const b = target.getBoundingClientRect()
      const x1 = a.left + a.width / 2 - base.left
      const y1 = a.top + a.height / 2 - base.top
      // always arrive at the left edge of the object's first row
      const x2 = b.left - base.left - 3
      const y2 = b.top - base.top + Math.min(14, b.height / 2)
      let d
      if (x2 > x1 + 24) {
        // frame → object (target is to the right): a gentle S-curve
        const bend = Math.max(30, (x2 - x1) / 2)
        d = `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`
      } else {
        // object → object in the same column: swing out to the right, then back in from the left
        const out = 36
        d = `M ${x1} ${y1} C ${x1 + out} ${y1}, ${x2 - out - 24} ${y2}, ${x2} ${y2}`
      }
      paths.push({ d, active: dot.dataset.active === '1', key: `${dot.dataset.src}->${dot.dataset.ref}` })
    })
    setArrows({ paths, width: canvas.scrollWidth, height: canvas.scrollHeight })
  }, [])

  useLayoutEffect(() => {
    measure()
  }, [step, measure])

  // the objects column stays pinned while frames scroll, so arrows must be redrawn on scroll
  const frameRequest = useRef(0)
  const onScroll = () => {
    cancelAnimationFrame(frameRequest.current)
    frameRequest.current = requestAnimationFrame(measure)
  }

  // deep recursion: keep the running frame visible
  const scrollRef = useRef(null)
  useLayoutEffect(() => {
    const box = scrollRef.current
    const active = box?.querySelector('.mframe.active')
    if (!box || !active) return
    const top = active.offsetTop
    if (top < box.scrollTop || top + active.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = top - 40
    }
    measure()
  }, [step, measure])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => measure())
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [measure])

  const activeIndex = step.stack.length - 1

  return (
    <div className="memory-scroll" ref={scrollRef} onScroll={onScroll}>
      <div className="memory" ref={canvasRef}>
        <div className="memory-col frames-col">
          <div className="memory-col-title">Frames</div>
          {step.stack.map((frame, i) => {
            const isActive = i === activeIndex
            const changes = variableChanges(step, prevStep, i)
            const entries = Object.entries(frame.locals)
            return (
              <div key={i} className={`mframe${isActive ? ' active' : ''}`}>
                <div className="mframe-head">
                  <span>{frame.func === 'global' ? 'Global frame' : frame.func}</span>
                  {isActive && <span className="mframe-badge">running</span>}
                </div>
                {entries.length === 0 && <div className="empty-note mframe-empty">no variables yet</div>}
                {entries.map(([name, value]) => (
                  <div key={name} className={`mrow${changes[name] ? ` is-${changes[name]}` : ''}`}>
                    <span className="mrow-name">{name}</span>
                    <span className="mrow-value">
                      <Cell value={value} heap={step.heap} src={`f${i}.${name}`} active={isActive} />
                    </span>
                  </div>
                ))}
              </div>
            )
          })}
        </div>

        <div className="memory-col objects-col">
          <div className="memory-col-title">Objects</div>
          {objectIds.length === 0 && <div className="empty-note">No lists, dicts or objects yet.</div>}
          {objectIds.map((id) => {
            const obj = step.heap[id]
            const before = prevStep?.heap[id]
            const changed = before && JSON.stringify(before) !== JSON.stringify(obj)
            return (
              <div key={id} className={`mobj${changed ? ' changed' : ''}`}>
                <div className="mobj-label">
                  {obj.type === 'object' ? `${obj.class} instance` : obj.type}
                  {changed && <span className="tag tag-changed">changed</span>}
                </div>
                <div data-obj={id} className="mobj-box">
                  <ObjectBody obj={obj} heap={step.heap} id={id} />
                </div>
              </div>
            )
          })}
        </div>

        <svg className="memory-arrows" width={arrows.width} height={arrows.height} aria-hidden="true">
          <defs>
            <marker id="arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#00AEEF" />
            </marker>
            <marker id="arrow-idle" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#6E7685" />
            </marker>
          </defs>
          {arrows.paths.map((p) => (
            <path
              key={p.key}
              d={p.d}
              fill="none"
              stroke={p.active ? '#00AEEF' : '#6E7685'}
              strokeWidth={p.active ? 2 : 1.5}
              markerEnd={`url(#${p.active ? 'arrow-active' : 'arrow-idle'})`}
            />
          ))}
        </svg>
      </div>
    </div>
  )
}

/** A value inside a frame row or an object cell: primitives inline, references as a dot with an arrow. */
function Cell({ value, heap, src, active = false }) {
  if (!value) return null
  if (value.kind === 'prim') {
    return <span className={`val-${value.type}`}>{valueText(value)}</span>
  }
  const obj = heap[value.id]
  if (!obj) return <span className="val-def">…</span>
  if (HIDDEN_TYPES.has(obj.type)) {
    return <span className="val-def">{obj.type === 'function' ? 'def' : obj.type} {obj.name}</span>
  }
  return (
    <span
      className={`ref-dot${active ? ' active' : ''}`}
      data-ref={value.id}
      data-src={src}
      data-active={active ? '1' : '0'}
      title={`points to ${valueText(value, heap)}`}
    />
  )
}

function ObjectBody({ obj, heap, id }) {
  if (['list', 'tuple', 'set', 'frozenset'].includes(obj.type)) {
    const showIndex = obj.type === 'list' || obj.type === 'tuple'
    if (obj.items.length === 0) return <div className="mobj-empty">empty {obj.type}</div>
    return (
      <div className="mlist">
        {obj.items.map((item, i) => (
          <div key={i} className="mlist-cell">
            {showIndex && <span className="mlist-index">{i}</span>}
            <span className="mlist-value"><Cell value={item} heap={heap} src={`o${id}[${i}]`} /></span>
          </div>
        ))}
        {obj.length > obj.items.length && (
          <div className="mlist-cell"><span className="mlist-value val-def">+{obj.length - obj.items.length}</span></div>
        )}
      </div>
    )
  }

  if (obj.type === 'dict') {
    if (obj.entries.length === 0) return <div className="mobj-empty">empty dict</div>
    return (
      <table className="mtable">
        <tbody>
          {obj.entries.map(([k, v], i) => (
            <tr key={i}>
              <th><Cell value={k} heap={heap} src={`o${id}.k${i}`} /></th>
              <td><Cell value={v} heap={heap} src={`o${id}.v${i}`} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }

  if (obj.type === 'object') {
    const attrs = Object.entries(obj.attrs)
    if (attrs.length === 0) return <div className="mobj-empty">no attributes yet</div>
    return (
      <table className="mtable">
        <tbody>
          {attrs.map(([name, v]) => (
            <tr key={name}>
              <th>{name}</th>
              <td><Cell value={v} heap={heap} src={`o${id}.${name}`} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }

  return <div className="mobj-empty">{obj.repr ?? obj.type}</div>
}
