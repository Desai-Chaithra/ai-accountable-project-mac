# Status

Accountable is a small CRM demo. FastAPI + SQLite behind React/Vite. This file says what
runs today, how to prove it and what is next. The visual direction is mockup 1, "Midnight
rail"; the rules are in `docs/spec.md`.

## Run it

Requires Node 20+, `uv`, and (for end-to-end tests) Chrome installed.

```bash
npm install
uv sync
npm run dev      # API on :8000, web on :5173 (opens the app)
```

Other commands:

```bash
npm run seed        # drop, recreate and reseed the database; prints counts
npm run gen:api     # regenerate frontend/src/api/generated.ts from FastAPI's OpenAPI
npm run lint        # ruff + TypeScript
npm test            # API, unit and end-to-end tests (needs Chrome)
```

The first backend start creates `backend/data/accountable.db` and seeds it with 12
organizations, 26 contacts, 32 deals and 40 activities. Dates are generated relative to the
day the seed runs, so every chart and follow-up is populated. Set `DATABASE_URL` to use a
different SQLite file (`.env.example` shows the shape); tests always use their own file.

## What works

- **P0 Skeleton** — one command starts both servers; `/api/health`.
- **P1 Data and seed** — five tables with checks, indexes and foreign keys; seed with the
  documented counts, date spread, three overdue and three upcoming follow-ups, contiguous
  positions and enforced foreign keys. One transaction per seed.
- **P2 Read API** — lists with `q` / `sort` / `dir` / `status` / `stage`, detail endpoints,
  `/api/pipeline`, `/api/dashboard`, `/api/options/*`, one error envelope. Aggregates run in
  SQL. Types in `frontend/src/api/generated.ts` come from the OpenAPI schema.
- **P3 Write API** — create/patch/delete for all four records, `PATCH /deals/{id}/move`,
  stage probabilities, close date on Won/Lost, position renumbering, contact-in-use 409,
  organization delete with `SET NULL`, cascades, one transaction per write.
- **P4 Shell and tokens** — Midnight sidebar and today's date, self-hosted brand fonts,
  focus rings, toasts, drawer and confirm dialog with focus trap and Escape, and the
  Organizations page with search, sort, add, edit and delete. Table state lives in the URL.
- **P5 Tables and details** — Contacts with the status filter, Deals with the late badge,
  and the organization, contact and deal detail pages with timelines. Add/Edit/Delete in
  drawers and dialogs; delete dialogs name counts and the contact-in-use deals.
- **P6 Pipeline** — six columns with per-column and board totals, cards, late badges,
  pointer and keyboard drag, one save per drop, optimistic move with rollback and a toast on
  failure, and an add-deal row at the top of every column.
- **P7 Dashboard** — four tiles, Sea Green revenue line, Marigold deals-won bars,
  hand-built six-stage funnel, 10 newest activities and follow-ups with done buttons.
- **P8 States, accessibility and resilience** — loading skeletons, empty and no-match states
  with clear-search, error toasts carrying the API message, labelled controls, chart text
  alternatives, `prefers-reduced-motion`, a clean console, and a layout that fits at 1024px.
- **P9 Hand-over** — this file, the mockup choice and status-filter decision in
  `docs/spec.md`, and the mockup README pointing at the chosen direction.

## Tests

`npm test` runs all three layers and fails if any layer fails.

- **73 API tests** (pytest): schema and seed, stage and move rules, derived figures,
  search/sort/delete rules, errors and validation, timeline ordering and follow-ups.
- **54 unit tests** (Vitest): money and date formatting, Zod rules, table URL state, chip and
  badge tones, timeline rendering and the board move/rollback reduction.
- **43 end-to-end tests** (Playwright, installed Chrome, freshly seeded test database):
  startup on every screen, Organizations, Contacts, Deals, Activities, Pipeline, Dashboard,
  reset, accessibility and the 1024px layout.

Latest run: all 170 tests green. `npm run lint` is clean.

## Acceptance checklist

Automated proof is necessary, not sufficient. Walk these in Chrome at 1280px and again at
1024px; each line names where the proof lives.

- [x] Start: `npm run dev` opens both servers and `/` shows sample data — `startup.spec.ts`
- [x] Add: create an organization, contact, deal and activity; each persists — table specs
- [x] Search: narrow a list and refresh; clear search restores the rows — organization/contact specs, `a11y.spec.ts`
- [x] Sort: click a sortable heading both ways and refresh — `organizations.spec.ts`, `tableParams` units
- [x] Edit: change a record, refresh, see the change — table specs
- [x] Delete: organization keeps records with no organization — `organizations.spec.ts`
- [x] Delete: main-contact delete is blocked with the deal list — `contacts.spec.ts`
- [x] Delete: a deal removes its activities and stage entries — `deals.spec.ts`, pytest cascade test
- [x] Filter: Contacts status combines with search and survives refresh — `contacts.spec.ts`
- [x] Drag across columns: stage, probability and close date update, totals move — `pipeline.spec.ts`
- [x] Drag within a column: order survives refresh — `pipeline.spec.ts`
- [x] Keyboard drag: Space, arrows, Space, Escape — `pipeline.spec.ts`
- [x] Failed save: card returns, toast explains, totals unchanged — `pipeline.spec.ts`
- [x] Log and complete a follow-up from a timeline and the dashboard — `activities.spec.ts`, `dashboard.spec.ts`
- [x] Dashboard figures match the API; a change shows on the next load — `dashboard.spec.ts`
- [ ] Visual pass against mockup 1 at 1280px and 1024px, by eye — token and border audit
- [ ] Second walk by someone following this file alone — fresh clone: `npm install`, `uv sync`, `npm run dev`, `npm test`, `npm run seed`

## Later (not in the MVP)

Sign-in and users, dark mode, phone layouts, global search, AI features, email/calendar/phone
integrations, other currencies, custom reports, tags and custom fields, configurable stages,
import/export, pagination, bulk actions, notifications and an audit trail.
