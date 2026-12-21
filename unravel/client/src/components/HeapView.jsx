import Value from './Value.jsx'

const HIDDEN_TYPES = new Set(['function', 'class', 'module'])

/** Draws the data objects (lists, dicts, objects…) that variables point to. */
export default function HeapView({ step, prevStep }) {
  const objects = Object.entries(step.heap).filter(([, obj]) => obj && !HIDDEN_TYPES.has(obj.type))
  if (objects.length === 0) {
    return (
      <div className="heap">
        <div className="viz-section-title">data</div>
        <div className="empty-note">No lists, dicts or objects yet.</div>
      </div>
    )
  }

  // how many frames point at each object (to show "shared by 3 frames")
  const refCount = {}
  for (const frame of step.stack) {
    for (const v of Object.values(frame.locals)) {
      if (v.kind === 'ref') refCount[v.id] = (refCount[v.id] ?? 0) + 1
    }
  }

  return (
    <div className="heap">
      <div className="viz-section-title">data</div>
      {objects.map(([id, obj]) => {
        const before = prevStep?.heap[id]
        const changed = before && JSON.stringify(before) !== JSON.stringify(obj)
        const shared = refCount[id] > 1 ? ` · shared by ${refCount[id]} variables` : ''
        return (
          <div key={id} className={`heap-obj${changed ? ' changed' : ''}`}>
            <div className="heap-label">
              {obj.type === 'object' ? obj.class : obj.type} #{id}{shared}
              {changed && <span className="tag tag-changed" style={{ marginLeft: 8 }}>changed</span>}
            </div>
            <HeapObject obj={obj} heap={step.heap} />
          </div>
        )
      })}
    </div>
  )
}

function HeapObject({ obj, heap }) {
  if (obj.type === 'dict') {
    return (
      <div className="kv">
        <div className="kv-head"><span className="kv-cell">KEY</span><span className="kv-cell">VALUE</span></div>
        {obj.entries.length === 0 && <div className="kv-row"><span className="kv-cell empty-note">empty</span></div>}
        {obj.entries.map(([k, v], i) => (
          <div key={i} className="kv-row">
            <span className="kv-cell"><Value value={k} heap={heap} /></span>
            <span className="kv-cell"><Value value={v} heap={heap} /></span>
          </div>
        ))}
      </div>
    )
  }

  if (['list', 'tuple', 'set', 'frozenset'].includes(obj.type)) {
    const showIndex = obj.type === 'list' || obj.type === 'tuple'
    return (
      <div className="cells">
        {obj.items.length === 0 && <span className="empty-note">empty {obj.type}</span>}
        {obj.items.map((item, i) => (
          <span key={i} className="cell">
            <Value value={item} heap={heap} />
            {showIndex && <span className="cell-index">{i}</span>}
          </span>
        ))}
        {obj.length > obj.items.length && <span className="cell">… +{obj.length - obj.items.length}</span>}
      </div>
    )
  }

  if (obj.type === 'object') {
    return (
      <div className="obj">
        {Object.entries(obj.attrs).map(([name, v]) => (
          <div key={name} className="var-row"><span>{name}</span><Value value={v} heap={heap} /></div>
        ))}
        {Object.keys(obj.attrs).length === 0 && <span className="empty-note">no attributes</span>}
      </div>
    )
  }

  return <div className="obj">{obj.repr ?? obj.type}</div>
}
