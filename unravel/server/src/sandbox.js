// Runs the tracer on user code and returns the trace.
//
// In 'docker' mode every run gets a fresh, locked-down container:
//   - no network            (--network none)
//   - limited memory / CPU  (--memory, --cpus, --pids-limit stops fork bombs)
//   - read-only filesystem  (--read-only, with a tiny writable /tmp)
//   - no Linux privileges   (--cap-drop ALL, no-new-privileges, user "nobody")
//   - deleted afterwards    (--rm), and killed if it runs too long
//
// In 'local' mode the tracer runs directly on this machine. That is NOT safe for
// other people's code: use it only while developing.

import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { config } from './config.js'

export class SandboxError extends Error {
  constructor(message, status = 500) {
    super(message)
    this.status = status
  }
}

/** The `docker run` arguments for one sandboxed run. Exported so tests can check them. */
export function dockerArgs(containerName, cfg = config) {
  return [
    'run',
    '--rm',
    '-i',
    '--name', containerName,
    '--network', 'none',
    '--memory', cfg.memory,
    '--memory-swap', cfg.memory, // same as --memory: no extra swap
    '--cpus', cfg.cpus,
    '--pids-limit', '64',
    '--read-only',
    '--tmpfs', '/tmp:rw,size=16m,noexec',
    '--cap-drop', 'ALL',
    '--security-opt', 'no-new-privileges',
    '--user', '65534:65534',
    cfg.dockerImage,
  ]
}

export function runTrace(code, cfg = config) {
  const containerName = `unravel-${randomUUID()}`
  const [command, args] = cfg.runnerMode === 'local'
    ? [cfg.pythonPath, ['-I', cfg.tracerPath]]
    : ['docker', dockerArgs(containerName, cfg)]

  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'] })
    const out = []
    let outBytes = 0
    let stderr = ''
    let finished = false

    const finish = (fn) => {
      if (finished) return
      finished = true
      clearTimeout(timer)
      fn()
    }

    const stop = () => {
      child.kill('SIGKILL')
      // killing the docker CLI does not always stop the container itself
      if (cfg.runnerMode !== 'local') spawn('docker', ['kill', containerName], { stdio: 'ignore' }).on('error', () => {})
    }

    // 422, not 408: browsers automatically resend a request that gets a 408,
    // which would run the user's slow code a second time.
    const timer = setTimeout(() => {
      stop()
      finish(() => reject(new SandboxError(`Your code took longer than ${cfg.timeoutMs / 1000} seconds and was stopped.`, 422)))
    }, cfg.timeoutMs)

    child.stdout.on('data', (chunk) => {
      outBytes += chunk.length
      if (outBytes > cfg.maxOutputBytes) {
        stop()
        finish(() => reject(new SandboxError('The trace is too large. Try a smaller input or fewer loop iterations.', 413)))
        return
      }
      out.push(chunk)
    })
    child.stderr.on('data', (chunk) => { stderr += chunk.toString().slice(0, 2000) })

    child.on('error', (err) => {
      finish(() => reject(new SandboxError(
        err.code === 'ENOENT'
          ? `Could not start "${command}". ${cfg.runnerMode === 'local' ? 'Is Python installed?' : 'Is Docker installed and running?'}`
          : err.message,
        503,
      )))
    })

    child.on('close', (exitCode) => {
      finish(() => {
        if (exitCode !== 0) {
          const hint = /Unable to find image|pull access denied/.test(stderr)
            ? ' The sandbox image is missing: run "npm run build:sandbox" in server/.'
            : ''
          // 137 = killed by the kernel, usually for using too much memory
          const message = exitCode === 137
            ? 'Your code used too much memory and was stopped.'
            : `The runner failed (exit code ${exitCode}).${hint}`
          console.error('[sandbox]', message, stderr.trim())
          reject(new SandboxError(message, exitCode === 137 ? 413 : 500))
          return
        }
        try {
          resolve(JSON.parse(Buffer.concat(out).toString('utf8')))
        } catch {
          reject(new SandboxError('The runner returned something that is not a trace.'))
        }
      })
    })

    child.stdin.on('error', () => {}) // the process may exit before reading everything
    child.stdin.end(code)
  })
}
