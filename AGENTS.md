# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work.

## Testing

`npm test` runs every layer and fails if any layer fails:

- `npm run test:api` — pytest: backend rules, endpoints, schema and seed
- `npm run test:web` — Vitest: frontend units (formatting, schemas, table state, board, chips, timeline)
- `npm run test:e2e` — Playwright in installed Chrome against a freshly seeded test database

Run `npm test` before calling work done, and `npm run lint` before committing. Do not skip,
weaken or delete a failing test to make the suite pass; fix the code or the test's premise.

On Windows PowerShell, if `npm` is blocked by the execution policy, use `npm.cmd`.
