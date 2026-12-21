import { valueText } from '../lib/trace.js'

// Shows one value: numbers/strings coloured by type, references as "→ dict #1".
export default function Value({ value, heap }) {
  if (!value) return null
  if (value.kind === 'prim') {
    return <span className={`val-${value.type}`}>{valueText(value)}</span>
  }
  const obj = heap?.[value.id]
  if (obj && ['function', 'class', 'module'].includes(obj.type)) {
    return <span className="val-def">{obj.type === 'function' ? 'def' : obj.type} {obj.name}</span>
  }
  return <span className="val-ref">→ {valueText(value, heap)}</span>
}
