import { createApp } from './app.js'
import { config } from './config.js'

const app = createApp()

app.listen(config.port, () => {
  console.log(`Unravel API on http://localhost:${config.port}  (runner: ${config.runnerMode})`)
  if (config.runnerMode === 'local') {
    console.warn('⚠  RUNNER_MODE=local runs code directly on this machine. Use it only for development.')
  }
})
