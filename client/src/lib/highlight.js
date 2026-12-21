// A small Python syntax highlighter.
// It splits one line of code into tokens: [{ type, text }, ...]
// Types: keyword, builtin, function, number, string, comment, punct, plain.

const KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break',
  'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally', 'for',
  'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not',
  'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield',
])

const BUILTINS = new Set([
  'print', 'len', 'range', 'int', 'str', 'float', 'list', 'dict', 'set', 'tuple',
  'sum', 'min', 'max', 'abs', 'sorted', 'enumerate', 'zip', 'map', 'filter', 'input',
])

// Order matters: the first pattern that matches at a position wins.
const PATTERNS = [
  ['comment', /^#.*/],
  ['string', /^[rbfuRBFU]{0,2}("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/],
  ['number', /^(?:0[xob][\da-f_]+|\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?)/i],
  ['name', /^[A-Za-z_]\w*/],
  ['space', /^\s+/],
  ['punct', /^[()[\]{}:,.;=+\-*/%<>!&|^~@]+/],
]

export function highlightLine(line) {
  const tokens = []
  let rest = line
  while (rest.length > 0) {
    let matched = false
    for (const [type, regex] of PATTERNS) {
      const m = rest.match(regex)
      if (!m) continue
      const text = m[0]
      let finalType = type
      if (type === 'name') {
        const after = rest.slice(text.length)
        if (KEYWORDS.has(text)) finalType = 'keyword'
        else if (BUILTINS.has(text)) finalType = 'builtin'
        else if (/^\s*\(/.test(after)) finalType = 'function'
        else finalType = 'plain'
      }
      if (type === 'space') finalType = 'plain'
      tokens.push({ type: finalType, text })
      rest = rest.slice(text.length)
      matched = true
      break
    }
    if (!matched) {
      tokens.push({ type: 'plain', text: rest[0] })
      rest = rest.slice(1)
    }
  }
  return tokens
}
