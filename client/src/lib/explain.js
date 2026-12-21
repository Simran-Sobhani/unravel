import { frameLabel, valueText, variableChanges } from './trace.js'

/**
 * One plain-English sentence describing what happens at this step.
 * Returns { parts: [{ text, style }], isError }
 * style: 'strong' | 'accent' | 'soft' | undefined
 */
export function explainStep(trace, index) {
  const steps = trace.steps
  const step = steps[index]
  const prev = steps[index - 1]
  const isLast = index === steps.length - 1

  if (isLast && trace.error) {
    const { type, message, line } = trace.error
    return {
      isError: true,
      parts: [
        { text: `${type}`, style: 'strong' },
        { text: ` on line ${line}: ${message}` },
      ],
    }
  }

  const top = step.stack[step.stack.length - 1]
  const caller = step.stack[step.stack.length - 2]
  const waiting = step.stack.slice(1, -2).map(frameLabel) // paused frames above the caller

  if (step.event === 'call') {
    const parts = [
      { text: caller ? frameLabel(caller) : 'The program', style: 'strong' },
      { text: ' calls ' },
      { text: frameLabel(top), style: 'accent' },
      { text: caller && caller.func !== 'global' ? ' and pauses until it gets the answer.' : '.' },
    ]
    if (waiting.length) {
      parts.push({ text: ` ${listText(waiting)} ${waiting.length > 1 ? 'are' : 'is'} still waiting too.`, style: 'soft' })
    }
    return { parts }
  }

  if (step.event === 'return') {
    if (top.func === 'global') {
      return { parts: [{ text: 'The program finished.', style: 'strong' }] }
    }
    return {
      parts: [
        { text: frameLabel(top), style: 'strong' },
        { text: ' returns ' },
        { text: valueText(step.return_value, step.heap), style: 'accent' },
        { text: caller ? ` to ${frameLabel(caller)}.` : '.' },
      ],
    }
  }

  if (step.event === 'exception') {
    return {
      isError: true,
      parts: [
        { text: `${step.exception.type} raised`, style: 'strong' },
        { text: `: ${step.exception.message}` },
      ],
    }
  }

  // A 'line' step: describe what the previous line did to the variables.
  const changes = variableChanges(step, prev, step.stack.length - 1)
  const names = Object.keys(changes)
  if (names.length) {
    const descriptions = names.map((name) => {
      const value = valueText(top.locals[name], step.heap)
      return changes[name] === 'new' ? `${name} = ${value} (new)` : `${name} is now ${value}`
    })
    return {
      parts: [
        { text: prev ? `Line ${prev.line} ran: ` : '' },
        { text: listText(descriptions), style: 'strong' },
        { text: `. Next up: line ${step.line}.`, style: 'soft' },
      ],
    }
  }
  return {
    parts: [
      { text: `Line ${step.line}`, style: 'strong' },
      { text: ` is about to run${top.func === 'global' ? '' : ` inside ${frameLabel(top)}`}.`, style: 'soft' },
    ],
  }
}

function listText(items) {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}
