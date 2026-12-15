# Unravel

**See your code think.** Unravel runs your code step by step and animates what happens inside: variables appearing in memory, the call stack growing and shrinking, arrays, linked lists and trees drawing themselves, and output building up line by line.

> 🚧 **Status:** in early development. Features are being built one at a time. See the [roadmap](#roadmap).

---

## Why

Reading code and *understanding* what it does are two different things. Beginners struggle to picture how variables change, how recursion unwinds, or how pointers move through a linked list. Unravel turns execution into something you can watch, pause and rewind.

## Features (planned)

- **Step-by-step execution:** play, pause, step forward and step backward through your program.
- **Live memory view:** see every variable, its value and its scope at each step.
- **Call stack visualization:** watch frames get pushed and popped, which makes recursion easy to follow.
- **Automatic data structure rendering:** lists drawn as arrays, plus stacks, queues, linked lists, trees and graphs detected and drawn as diagrams.
- **Output console:** program output appears exactly at the step it was produced.
- **Safe sandboxed execution:** user code runs in an isolated container with time and memory limits.
- **Accounts and saved snippets:** save your code and come back to it later.
- **Shareable links:** send someone a link that replays your visualization.
- **Algorithm gallery:** ready-made examples like sorting, BFS/DFS and recursion classics.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, Monaco Editor, Framer Motion / D3 for animations |
| Backend API | Node.js, Express |
| Code runner | Python with `sys.settrace`, inside Docker containers |
| Database | PostgreSQL with Prisma ORM |
| Auth | JWT-based authentication |
| CI | GitHub Actions |

The first supported language is **Python**. More may come later.

## How it works

```
┌──────────────┐    code     ┌──────────────┐   run in sandbox   ┌──────────────────┐
│   Frontend   │ ──────────▶ │  Express API │ ─────────────────▶ │  Python runner   │
│ (React +     │             │              │                    │  (Docker, traced │
│  animations) │ ◀────────── │              │ ◀───────────────── │   with settrace) │
└──────────────┘   trace     └──────┬───────┘   step-by-step     └──────────────────┘
                                    │            trace (JSON)
                                    ▼
                             ┌──────────────┐
                             │  PostgreSQL  │  users, snippets, share links
                             └──────────────┘
```

1. You write code in the editor and hit **Visualize**.
2. The API sends it to a sandboxed Python runner.
3. The runner executes it line by line and records a **trace**: for each step, the current line, the variables, the call stack, the heap objects and any output.
4. The frontend plays that trace back as an animation.

## Roadmap

- [ ] **Phase 0: Setup:** repo, README, project structure, linting
- [ ] **Phase 1: Tracer:** Python script that records an execution trace as JSON
- [ ] **Phase 2: Player:** frontend that steps through a trace (line highlight + variables)
- [ ] **Phase 3: API + sandbox:** Express endpoint that runs code safely in Docker
- [ ] **Phase 4: Visuals:** call stack, heap objects, arrows between references
- [ ] **Phase 5: Data structures:** detect and draw arrays, linked lists, trees, graphs
- [ ] **Phase 6: Users:** auth, saved snippets, shareable links
- [ ] **Phase 7: Polish:** algorithm gallery, themes, tests, CI, deployment

## Getting started

> Setup instructions will be added as the first features land.

## Project structure

```
unravel/
├── client/     # React frontend
├── server/     # Express API
├── runner/     # Python tracer + Docker sandbox
└── docs/       # design notes
```

## Contributing

This is a personal learning project, but suggestions and issues are welcome. Feel free to open one.

## License

[MIT](LICENSE) © 2026 Simran Sobhani