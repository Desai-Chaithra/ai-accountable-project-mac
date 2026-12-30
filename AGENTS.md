
# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first: it describes the whole product as it stands today, with nothing missing and nothing extra.

Each change has a folder, `docs/changes/<branch name>/`, holding that change's `intent.md` (the problem, outcome and success criteria) and `plan.md` (the files, order of work, risks and proof). Read only the current change's folder; the other folders are history.

- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: the coding guidelines to follow

Update `docs/STATUS.md` when you finish a piece of work.

If a change adds or changes a colour token, file, command or other behaviour, update `docs/spec.md` in the same change. It describes the product as it is, with nothing missing and nothing extra.

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.

## Checking and testing

Run `npm run check` from the project root before calling any work finished, and fix failures until it passes.

Running `npm` or `uv` can rewrite `package-lock.json` or `uv.lock`. Don't leave lockfile changes in the diff unless a dependency changed.

`npm run check` runs all of these, and fails if any of them fails:

- Prettier and ESLint for the frontend, with the recommended TypeScript, React Hooks and accessibility rules
- `ruff format --check` and `ruff check` for the backend
- A maximum cyclomatic complexity of 15 per function, through ESLint's `complexity` rule and ruff's `C901`
- `tsc` for the frontend and `ty` for the backend
- gitleaks across the repository, allowing the git-ignored `.env`
- `npm test`, with at least 80% unit test coverage

`npm run check:quick` runs the same checks and unit tests without the end-to-end tests. CI runs `npm run check:quick`, so the end-to-end tests run only on your computer; run `npm run check` before each merge. `npm run format` fixes the frontend and backend formatting.

`npm test` runs the type check, the backend unit tests (pytest), the frontend unit tests (Vitest) and the end-to-end tests (Playwright), ends with a summary, and exits with an error if any of them failed. It takes about two minutes on 10 cores, and uses its own temporary databases. It picks the number of end-to-end workers from the machine's cores and memory. `ACCOUNTABLE_TEST_WORKERS=2 npm test` sets it by hand.

Pytest and Playwright refuse to start on their own, because `npm test` is what sets up those databases.
