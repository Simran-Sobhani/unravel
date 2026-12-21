import express from 'express'
import { config } from './config.js'
import { runTrace, SandboxError } from './sandbox.js'

/** A tiny in-memory rate limiter: at most N requests per IP per window. */
function rateLimit({ windowMs, maxRequests }) {
  const hits = new Map() // ip -> { count, resetAt }
  return (req, res, next) => {
    const now = Date.now()
    const entry = hits.get(req.ip)
    if (!entry || entry.resetAt <= now) {
      hits.set(req.ip, { count: 1, resetAt: now + windowMs })
      return next()
    }
    entry.count += 1
    if (entry.count > maxRequests) {
      res.set('Retry-After', Math.ceil((entry.resetAt - now) / 1000))
      return res.status(429).json({ error: 'Too many runs. Wait a minute and try again.' })
    }
    next()
  }
}

export function createApp({ run = runTrace, cfg = config, log = (msg) => console.log(`[trace] ${msg}`) } = {}) {
  const app = express()
  app.use(express.json({ limit: '64kb' }))

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, runner: cfg.runnerMode })
  })

  app.post('/api/trace', rateLimit(cfg.rateLimit), async (req, res) => {
    const { code } = req.body ?? {}
    if (typeof code !== 'string' || code.trim() === '') {
      return res.status(400).json({ error: 'Send your Python code as { "code": "..." }.' })
    }
    if (code.length > cfg.maxCodeLength) {
      return res.status(413).json({ error: `Code is too long (max ${cfg.maxCodeLength.toLocaleString()} characters).` })
    }

    const started = Date.now()
    try {
      const trace = await run(code, cfg)
      res.json(trace)
      log(`ran ${trace.steps?.length ?? 0} steps in ${Date.now() - started}ms`)
    } catch (err) {
      const status = err instanceof SandboxError ? err.status : 500
      res.status(status).json({ error: err instanceof SandboxError ? err.message : 'Something went wrong running your code.' })
      log(`failed (${status}) after ${Date.now() - started}ms: ${err.message}`)
    }
  })

  // bad JSON bodies and other errors come back as JSON, not HTML
  app.use((err, req, res, next) => {
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' })
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body is not valid JSON.' })
    next(err)
  })

  return app
}
