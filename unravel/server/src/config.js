// All the server's settings in one place. Each can be changed with an environment variable.
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))

export const config = {
  port: Number(process.env.PORT ?? 3001),

  // 'docker' (safe, the default) or 'local' (runs on your machine: only for development)
  runnerMode: process.env.RUNNER_MODE ?? 'docker',
  dockerImage: process.env.RUNNER_IMAGE ?? 'unravel-runner',
  pythonPath: process.env.PYTHON ?? 'python3',
  tracerPath: path.resolve(here, '../../runner/tracer.py'),

  // limits for each run
  maxCodeLength: 10_000, // characters of user code
  timeoutMs: 10_000, // wall-clock time before the run is killed
  maxOutputBytes: 5 * 1024 * 1024, // size of the trace sent back
  memory: '128m',
  cpus: '0.5',

  // basic rate limit per IP address
  rateLimit: { windowMs: 60_000, maxRequests: 20 },
}
