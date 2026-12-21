# Running Unravel locally

You need **Python 3**, **Node.js 20+** and **Docker Desktop** (running).

## 1. Build the sandbox image (once, and again whenever `runner/tracer.py` changes)

```bash
cd server
npm install
npm run build:sandbox
```

## 2. Start the API (terminal 1)

```bash
cd server
npm run dev
```

It listens on http://localhost:3001. Each run happens in a fresh Docker container with
no network, 128 MB of memory, half a CPU, a read-only filesystem and a 10-second limit.

Developing without Docker? `RUNNER_MODE=local npm run dev` runs the tracer directly on
your machine. Never use local mode for code from other people.

## 3. Start the app (terminal 2)

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173. Requests to `/api` are forwarded to the API.

## Tests

```bash
cd runner && python3 -m pytest -q tests   # tracer
cd server && npm test                      # API (runs without Docker)
```

## Example programs

Every `.py` file in `runner/examples/` appears in the app's Example menu. They are traced
automatically when you run `npm run dev` in `client/` (or with `npm run traces`).
