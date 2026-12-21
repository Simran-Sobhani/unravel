// Helpers that read the trace produced by runner/tracer.py.

/** Short text for a value inside a sentence, e.g. 5, "hi", dict #1 */
export function valueText(value, heap) {
  if (!value) return '?'
  if (value.kind === 'prim') {
    if (value.type === 'str') return JSON.stringify(value.value)
    if (value.type === 'NoneType') return 'None'
    if (value.type === 'bool') return value.value ? 'True' : 'False'
    return String(value.value)
  }
  const obj = heap?.[value.id]
  return `${obj?.class ?? obj?.type ?? 'object'} #${value.id}`
}

/** "fibonacci(2)": function name plus its simple (non-reference) arguments. */
export function frameLabel(frame) {
  if (frame.func === 'global') return 'global'
  // newer traces list the argument names; older ones: fall back to every simple value
  const values = frame.args
    ? frame.args.filter((name) => name !== 'self').map((name) => frame.locals[name])
    : Object.values(frame.locals)
  const args = values.filter((v) => v && v.kind === 'prim').map((v) => valueText(v))
  return `${frame.func}(${args.join(', ')})`
}

/** All output printed up to and including step `index`. */
export function outputUpTo(steps, index) {
  let out = ''
  for (let i = 0; i <= index && i < steps.length; i++) out += steps[i].stdout_delta
  return out
}

/**
 * Compare a frame's variables with the same frame one step earlier.
 * Returns { name: 'new' | 'changed' } for the variables that differ.
 */
export function variableChanges(step, prevStep, frameIndex) {
  const frame = step.stack[frameIndex]
  const prevFrame = prevStep?.stack[frameIndex]
  const changes = {}
  if (!prevFrame || prevFrame.func !== frame.func) {
    // a brand-new frame: every variable in it is new (except on the very first step)
    if (prevStep) for (const name of Object.keys(frame.locals)) changes[name] = 'new'
    return changes
  }
  for (const [name, value] of Object.entries(frame.locals)) {
    const before = prevFrame.locals[name]
    if (!before) changes[name] = 'new'
    else if (JSON.stringify(before) !== JSON.stringify(value)) changes[name] = 'changed'
  }
  return changes
}

/**
 * Build the call tree for the whole run.
 * Each node: { id, label, parent, children, callStep, returnStep, returnValue }
 * Steps are 0-based indexes into trace.steps.
 */
export function buildCallTree(steps) {
  const nodes = []
  const open = [] // stack of node ids for calls that have not returned yet
  steps.forEach((step, i) => {
    if (step.func === 'global') return
    if (step.event === 'call') {
      const frame = step.stack[step.stack.length - 1]
      const node = {
        id: nodes.length,
        label: frameLabel(frame),
        parent: open.length ? open[open.length - 1] : null,
        children: [],
        callStep: i,
        returnStep: null,
        returnValue: null,
      }
      if (node.parent !== null) nodes[node.parent].children.push(node.id)
      nodes.push(node)
      open.push(node.id)
    } else if (step.event === 'return' && open.length) {
      const node = nodes[open.pop()]
      node.returnStep = i
      node.returnValue = step.return_value
    }
  })
  return nodes
}

/** Status of a call-tree node at step `index`. */
export function nodeStatus(node, index, runningId) {
  if (node.callStep > index) return 'future'
  if (node.returnStep !== null && node.returnStep < index) return 'done'
  return node.id === runningId ? 'running' : 'waiting'
}

/** The id of the deepest call that is active at step `index`. */
export function runningNodeId(nodes, index) {
  let running = null
  for (const node of nodes) {
    const started = node.callStep <= index
    const notReturned = node.returnStep === null || node.returnStep >= index
    if (started && notReturned) running = node.id // later calls are deeper
  }
  return running
}

/**
 * Lay the tree out: leaves get evenly spaced x positions, parents sit
 * centred above their children. Returns { positions: {id: {x, y}}, width, height }.
 */
export function layoutTree(nodes, { nodeWidth = 110, gapX = 16, levelHeight = 72 } = {}) {
  const positions = {}
  let nextX = 0
  let maxDepth = 0
  const place = (id, depth) => {
    const node = nodes[id]
    maxDepth = Math.max(maxDepth, depth)
    if (node.children.length === 0) {
      positions[id] = { x: nextX, y: depth * levelHeight }
      nextX += nodeWidth + gapX
    } else {
      node.children.forEach((c) => place(c, depth + 1))
      const first = positions[node.children[0]].x
      const last = positions[node.children[node.children.length - 1]].x
      positions[id] = { x: (first + last) / 2, y: depth * levelHeight }
    }
  }
  nodes.filter((n) => n.parent === null).forEach((root) => place(root.id, 0))
  return {
    positions,
    width: Math.max(0, nextX - gapX),
    height: (maxDepth + 1) * levelHeight - (levelHeight - 34),
  }
}

/** A short readable preview: [5, 3], {0: 0, 1: 1}, Node(val=1, next=Node), "hi", 4 */
export function previewText(value, heap, depth = 0) {
  if (!value) return '?'
  if (value.kind === 'prim') return valueText(value)
  const obj = heap?.[value.id]
  if (!obj) return '…'
  if (depth > 1) return obj.type === 'object' ? obj.class : '…'
  const inner = (v) => previewText(v, heap, depth + 1)
  const more = (shown, total) => (total > shown ? ', …' : '')
  switch (obj.type) {
    case 'list': return `[${obj.items.slice(0, 6).map(inner).join(', ')}${more(Math.min(6, obj.items.length), obj.length)}]`
    case 'tuple': return `(${obj.items.slice(0, 6).map(inner).join(', ')}${more(Math.min(6, obj.items.length), obj.length)})`
    case 'set': case 'frozenset': return `{${obj.items.slice(0, 6).map(inner).join(', ')}${more(Math.min(6, obj.items.length), obj.length)}}`
    case 'dict': return `{${obj.entries.slice(0, 4).map(([k, v]) => `${inner(k)}: ${inner(v)}`).join(', ')}${more(Math.min(4, obj.entries.length), obj.length)}}`
    case 'object': {
      const attrs = Object.entries(obj.attrs).slice(0, 3).map(([k, v]) => `${k}=${inner(v)}`)
      return `${obj.class}(${attrs.join(', ')})`
    }
    case 'function': return `function ${obj.name}`
    case 'class': return `class ${obj.name}`
    default: return obj.repr ?? obj.type
  }
}
