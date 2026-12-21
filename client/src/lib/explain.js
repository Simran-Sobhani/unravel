import { frameLabel, previewText as valueText } from './trace.js'

// Turns each step of the trace into a plain-English sentence.
// The tracer tells us what kind of line runs (and, for conditions, the real values);
// the next step tells us the result (new variable values, output, where it went).
//
// narrate(trace, i) → { line, where, tone, parts: [{ text, style }] }
//   style: 'code' | 'value' | 'true' | 'false' | 'soft' | undefined
//   tone:  'call' | 'return' | 'check' | 'error' | 'loop' | 'normal'

const OPS = { Add: '+', Sub: '-', Mult: '*', Div: '/', FloorDiv: '//', Mod: '%', Pow: '**' }

export function narrate(trace, i) {
  const steps = trace.steps
  const step = steps[i]
  const next = steps[i + 1]
  const top = step.stack[step.stack.length - 1]
  const caller = step.stack[step.stack.length - 2]
  const where = top.func === 'global' ? 'global' : frameLabel(top)
  const base = { line: step.line, where }

  if (i === steps.length - 1 && trace.error) {
    const { type, message } = trace.error
    return { ...base, tone: 'error', parts: [{ text: `${type}: `, style: 'false' }, { text: message }] }
  }

  if (step.event === 'call') {
    const parts = [{ text: 'Calls ' }, { text: frameLabel(top), style: 'code' }, { text: '. A new frame starts' }]
    if (caller && caller.func !== 'global') {
      parts.push({ text: '; ' }, { text: frameLabel(caller), style: 'code' }, { text: ' waits for its answer.' })
    } else {
      parts.push({ text: '.' })
    }
    return { ...base, tone: 'call', parts }
  }

  if (step.event === 'return') {
    if (top.func === 'global') return { ...base, tone: 'return', parts: [{ text: 'The program finished.' }] }
    const parts = [
      { text: frameLabel(top), style: 'code' },
      { text: ' is done and returns ' },
      { text: valueText(step.return_value, step.heap), style: 'value' },
    ]
    if (caller) parts.push({ text: caller.func === 'global' ? ' to the main program.' : ' to ' }, ...(caller.func === 'global' ? [] : [{ text: frameLabel(caller), style: 'code' }, { text: '.' }]))
    return { ...base, tone: 'return', parts }
  }

  if (step.event === 'exception') {
    return {
      ...base,
      tone: 'error',
      parts: [{ text: `${step.exception.type} raised: `, style: 'false' }, { text: step.exception.message }],
    }
  }

  return { ...base, ...describeLine(step, next) }
}

/** What a 'line' step does, using the tracer's info and the step after it. */
function describeLine(step, next) {
  const info = step.explain
  if (!info) return { tone: 'normal', parts: [{ text: `Runs line ${step.line}.` }] }

  const depth = step.stack.length
  const sameFrameNext = next && next.stack.length === depth ? next.stack[depth - 1] : null
  const callsSomething = next && next.event === 'call' && next.stack.length > depth
  const valueAfter = (name) => sameFrameNext?.locals?.[name]
  const printed = next?.stdout_delta?.replace(/\n$/, '')

  switch (info.kind) {
    case 'def':
      return {
        tone: 'normal',
        parts: [
          { text: 'Defines the function ' },
          { text: `${info.name}(${info.params.join(', ')})`, style: 'code' },
          { text: '. Its code only runs when it is called.', style: 'soft' },
        ],
      }

    case 'class':
      return {
        tone: 'normal',
        parts: [
          { text: 'Creates the class ' },
          { text: info.name, style: 'code' },
          ...(info.methods.length
            ? [{ text: ' with methods ' }, { text: info.methods.join(', '), style: 'code' }, { text: '.' }]
            : [{ text: '.' }]),
        ],
      }

    case 'if':
    case 'elif':
    case 'while': {
      // the tracer evaluates simple conditions; otherwise work out the answer from where Python went next
      const inBody = next && info.body && next.line >= info.body[0] && next.line <= info.body[1] && next.stack.length === depth
      const result = info.result ?? (next ? inBody : undefined)
      const parts = [{ text: 'Checks ' }, { text: info.test, style: 'code' }]
      if (info.values && info.values !== info.test) parts.push({ text: ' → ' }, { text: info.values, style: 'value' })
      if (result !== undefined) parts.push({ text: ' → ' }, { text: result ? 'True' : 'False', style: result ? 'true' : 'false' })
      if (info.kind === 'while') {
        parts.push({ text: result ? ', so the loop runs again.' : ', so the loop stops.', style: 'soft' })
      } else if (result) {
        parts.push({ text: ', so it runs the indented block.', style: 'soft' })
      } else if (next) {
        parts.push({ text: `, so it skips to line ${next.line}.`, style: 'soft' })
      }
      return { tone: 'check', parts }
    }

    case 'for': {
      const inBody = next && next.stack.length === depth && next.line >= info.body[0] && next.line <= info.body[1]
      if (inBody) {
        const value = valueAfter(info.target)
        return {
          tone: 'loop',
          parts: [
            { text: 'Loop: takes the next item from ' },
            { text: info.iter, style: 'code' },
            ...(value ? [{ text: ', so ' }, { text: `${info.target} = ${valueText(value, next.heap)}`, style: 'value' }, { text: '.' }] : [{ text: '.' }]),
          ],
        }
      }
      return {
        tone: 'loop',
        parts: [{ text: 'No items left in ' }, { text: info.iter, style: 'code' }, { text: ', so the loop ends.' }],
      }
    }

    case 'swap':
      return {
        tone: 'normal',
        parts: [
          { text: 'Swaps ' },
          { text: info.names[0], style: 'code' },
          { text: ' and ' },
          { text: info.names[1], style: 'code' },
          ...(info.values ? [{ text: ': ' }, { text: `${info.values[0]} ↔ ${info.values[1]}`, style: 'value' }, { text: '.' }] : [{ text: '.' }]),
        ],
      }

    case 'assign': {
      const target = info.targets.join(' = ')
      if (callsSomething) {
        return {
          tone: 'normal',
          parts: [
            { text: 'To work out ' },
            { text: `${target} = ${info.value}`, style: 'code' },
            { text: ', it first calls ' },
            { text: frameLabel(next.stack[next.stack.length - 1]), style: 'code' },
            { text: '.' },
          ],
        }
      }
      const simple = /^[A-Za-z_]\w*$/.test(target) ? valueAfter(target) : null
      if (simple) {
        const shown = valueText(simple, next.heap)
        const parts = [{ text: 'Sets ' }, { text: `${target} = ${shown}`, style: 'value' }]
        if (info.value !== shown) parts.push({ text: ' (from ', style: 'soft' }, { text: info.value, style: 'code' }, { text: ')', style: 'soft' })
        return { tone: 'normal', parts: [...parts, { text: '.' }] }
      }
      return { tone: 'normal', parts: [{ text: 'Updates ' }, { text: `${target} = ${info.value}`, style: 'code' }, { text: '.' }] }
    }

    case 'augassign': {
      const op = OPS[info.op] ?? '?'
      const after = /^[A-Za-z_]\w*$/.test(info.target) ? valueAfter(info.target) : null
      return {
        tone: 'normal',
        parts: [
          { text: 'Updates ' },
          { text: `${info.target} ${op}= ${info.value}`, style: 'code' },
          ...(after ? [{ text: ', so ' }, { text: `${info.target} = ${valueText(after, next.heap)}`, style: 'value' }, { text: '.' }] : [{ text: '.' }]),
        ],
      }
    }

    case 'return': {
      const ret = next && next.event === 'return' && next.stack.length === depth ? next.return_value : null
      return {
        tone: 'return',
        parts: [
          { text: 'Returns ' },
          { text: info.value ?? 'None', style: 'code' },
          ...(ret && info.value !== valueText(ret) ? [{ text: ' = ' }, { text: valueText(ret, next.heap), style: 'value' }] : []),
          { text: '.' },
        ],
      }
    }

    case 'call':
      if (callsSomething) {
        return { tone: 'normal', parts: [{ text: 'Runs ' }, { text: info.expr, style: 'code' }, { text: '.' }] }
      }
      return {
        tone: 'normal',
        parts: [
          { text: 'Runs ' },
          { text: info.expr, style: 'code' },
          ...(printed ? [{ text: ', which prints ' }, { text: printed, style: 'value' }] : []),
          { text: '.' },
        ],
      }

    case 'import':
      return { tone: 'normal', parts: [{ text: 'Imports ' }, { text: info.names.join(', '), style: 'code' }, { text: '.' }] }

    case 'break':
      return { tone: 'loop', parts: [{ text: 'break', style: 'code' }, { text: ': leaves the loop early.' }] }
    case 'continue':
      return { tone: 'loop', parts: [{ text: 'continue', style: 'code' }, { text: ': skips to the next loop round.' }] }
    case 'pass':
      return { tone: 'normal', parts: [{ text: 'pass', style: 'code' }, { text: ': does nothing.' }] }

    default:
      return { tone: 'normal', parts: [{ text: `Runs line ${step.line}.` }] }
  }
}
