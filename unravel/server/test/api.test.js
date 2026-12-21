// Run with: npm test   (uses Node's built-in test runner)
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { config } from '../src/config.js'
import { dockerArgs, runTrace } from '../src/sandbox.js'

// Tests run the tracer locally (no Docker needed), with small limits.
const testConfig = { ...config, runnerMode: 'local', timeoutMs: 3000, rateLimit: { windowMs: 60_000, maxRequests: 100 } }
const quiet = () => {}

let server
let baseUrl

before(async () => {
  const app = createApp({ cfg: testConfig, log: quiet })
  await new Promise((resolve) => { server = app.listen(0, resolve) })
  baseUrl = `http://localhost:${server.address().port}`
})

after(() => server.close())

const post = (body) => fetch(`${baseUrl}/api/trace`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: typeof body === 'string' ? body : JSON.stringify(body),
})

describe('POST /api/trace', () => {
  it('returns a trace for valid code', async () => {
    const res = await post({ code: 'x = 2\nprint(x * 3)' })
    assert.equal(res.status, 200)
    const trace = await res.json()
    assert.equal(trace.error, null)
    const output = trace.steps.map((s) => s.stdout_delta).join('')
    assert.equal(output, '6\n')
  })

  it('reports errors in the user code inside the trace', async () => {
    const res = await post({ code: 'x = 1 / 0' })
    assert.equal(res.status, 200)
    const trace = await res.json()
    assert.equal(trace.error.type, 'ZeroDivisionError')
  })

  it('rejects a missing or empty code field', async () => {
    assert.equal((await post({})).status, 400)
    assert.equal((await post({ code: '   ' })).status, 400)
  })

  it('rejects code that is too long', async () => {
    const res = await post({ code: 'x = 1\n'.repeat(5000) })
    assert.equal(res.status, 413)
  })

  it('rejects invalid JSON', async () => {
    const res = await post('{not json')
    assert.equal(res.status, 400)
  })

  it('stops code that runs too long', async () => {
    // one huge built-in call: no Python lines run, so only the timeout can stop it
    const res = await post({ code: 'sum(range(10**12))' })
    assert.equal(res.status, 422)
    assert.match((await res.json()).error, /took longer/)
  })
})

describe('rate limiting', () => {
  it('returns 429 after too many requests', async () => {
    const app = createApp({ cfg: { ...testConfig, rateLimit: { windowMs: 60_000, maxRequests: 2 } }, run: async () => ({ steps: [] }), log: quiet })
    const limited = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)) })
    const url = `http://localhost:${limited.address().port}/api/trace`
    const send = () => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"code":"x=1"}' })
    assert.equal((await send()).status, 200)
    assert.equal((await send()).status, 200)
    assert.equal((await send()).status, 429)
    limited.close()
  })
})

describe('docker sandbox settings', () => {
  const args = dockerArgs('test-container')
  const value = (flag) => args[args.indexOf(flag) + 1]

  it('cuts off the network', () => assert.equal(value('--network'), 'none'))
  it('limits memory and CPU', () => {
    assert.equal(value('--memory'), config.memory)
    assert.equal(value('--memory-swap'), config.memory)
    assert.equal(value('--cpus'), config.cpus)
    assert.equal(value('--pids-limit'), '64')
  })
  it('makes the filesystem read-only', () => assert.ok(args.includes('--read-only')))
  it('drops all privileges', () => {
    assert.equal(value('--cap-drop'), 'ALL')
    assert.equal(value('--security-opt'), 'no-new-privileges')
    assert.equal(value('--user'), '65534:65534')
  })
  it('removes the container afterwards', () => assert.ok(args.includes('--rm')))
  it('ends with the runner image', () => assert.equal(args[args.length - 1], config.dockerImage))
})

describe('runTrace (local mode)', () => {
  it('handles code that reads a lot of output', async () => {
    const trace = await runTrace('for i in range(3):\n    print(i)', testConfig)
    assert.equal(trace.steps.map((s) => s.stdout_delta).join(''), '0\n1\n2\n')
  })
})
