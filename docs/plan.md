# Accountable MVP: build plan

How the MVP in `docs/spec.md` gets built, in what order, what could go wrong, and how we prove it works. `docs/intent.md` and `docs/TECH_STACK.md` still win if anything here disagrees with them.

Today the repository holds only `docs/`, the course material and the three HTML mockups. Everything below is new.

---

## 1. Files that change

### Created: repository root

| Path | Why |
|---|---|
| `package.json` | npm scripts `dev`, `test`, `seed`, `build`, `lint`, `gen:api`; `frontend/` as a workspace |
| `package-lock.json` | generated, committed |
| `pyproject.toml` | FastAPI, uvicorn, SQLAlchemy, pytest, ruff |
| `uv.lock` | generated, committed |
| `concurrently` config lives in `package.json`, no extra file | one command starts both servers |
| `.gitignore` | add `backend/data/*.db`, `frontend/dist/`, `test-results/`, `playwright-report/` |
| `.env.example` | `DATABASE_URL` override for tests, no secrets |

### Created: backend

| Path | Why |
|---|---|
| `backend/app/main.py` | app factory, CORS, router registration, startup seed, global exception handler |
| `backend/app/db.py` | engine, connection helper, schema creation, `DATABASE_URL` reading (the only settings file — no `config.py` for one variable) |
| `backend/app/tables.py` | SQLAlchemy Core tables, checks, indexes, foreign keys. Named `tables.py`, not `schema.py`, so it cannot be confused with `schemas.py` |
| `backend/app/seed.py` | sample data generated relative to today; used by startup and `npm run seed` |
| `backend/app/schemas.py` | Pydantic request and response models (the FastAPI convention for this name) |
| `backend/app/errors.py` | one error shape and the code → status map |
| `backend/app/dates.py` | `today()`, the 12-month window and month bucketing — every date rule in one small module, overridable in tests |
| `backend/app/routers/dashboard.py` | `/api/dashboard`, thin: parses nothing, returns what the service builds |
| `backend/app/routers/organizations.py` | list, create, detail, patch, delete |
| `backend/app/routers/contacts.py` | list, create, detail, patch, delete |
| `backend/app/routers/deals.py` | list, create, detail, patch, move, delete |
| `backend/app/routers/activities.py` | create, patch, delete |
| `backend/app/routers/options.py` | select options for organizations and contacts |
| `backend/app/services/deals.py` | stage rules, probability, close-date rule, positions, per-column and board totals |
| `backend/app/services/timelines.py` | activity + stage-change union, ordering, limit |
| `backend/app/services/search.py` | `LIKE` escaping, sort allowlists, "No organization" ordering |
| `backend/app/services/dashboard.py` | the dashboard aggregates, in SQL, testable without HTTP |
| `backend/app/services/pipeline.py` | assembles the six ordered columns from positions and totals |
| `backend/tests/conftest.py` | temp SQLite file per test module, seeded fixture, frozen date |
| `backend/tests/test_*.py` | see section 4 |

### Created: frontend

| Path | Why |
|---|---|
| `frontend/package.json`, `frontend/vite.config.ts`, `frontend/tsconfig*.json`, `frontend/index.html` | Vite app; `/api` proxy to port 8000 |
| `frontend/src/main.tsx`, `App.tsx`, `routes.tsx` | entry, providers, route table from spec 3.6 |
| `frontend/src/api/client.ts` | fetch wrapper, error shape → thrown `ApiError` |
| `frontend/src/api/generated.ts` | response types generated from the backend's OpenAPI schema by `npm run gen:api`; never hand-edited |
| `frontend/src/api/types.ts` | the few view-model types that are not in the API (`ColumnDef` rows, filter state) |
| `frontend/src/api/queries.ts` | query keys, hooks, invalidation rules |
| `frontend/src/ui/Money.tsx`, `StageChip.tsx`, `StatusChip.tsx`, `LateBadge.tsx`, `Button.tsx` | brand primitives with no data fetching. One place decides what a stage looks like |
| `frontend/src/ui/EmptyState.tsx`, `Toast.tsx`, `Skeleton.tsx`, `PageHeader.tsx`, `Panel.tsx` | chrome and states, also dumber than the data layer |
| `frontend/src/components/AppShell.tsx` | sidebar, active pill, today's date, main scroll area |
| `frontend/src/components/DataTable.tsx` | TanStack Table wrapper, sort headers, loading/empty/no-match |
| `frontend/src/components/Drawer.tsx`, `ConfirmDialog.tsx` | Radix Dialog shells, focus trap, Escape |
| `frontend/src/components/Timeline.tsx` | mixed activity and stage-change list, inline menu |
| `frontend/src/components/ActivityForm.tsx` | add/edit activity drawer |
| `frontend/src/components/StageStepper.tsx` | six-stage control on the deal page |
| `frontend/src/components/Field.tsx` | label + control + error, the one form row every form uses |
| `frontend/src/pages/Dashboard.tsx` | tiles, line, bar, funnel, recent, follow-ups |
| `frontend/src/pages/Organizations.tsx`, `OrganizationDetail.tsx` | table and detail |
| `frontend/src/pages/Contacts.tsx`, `ContactDetail.tsx` | table with status filter, detail |
| `frontend/src/pages/Deals.tsx`, `DealDetail.tsx` | table with late rows, detail |
| `frontend/src/pages/Pipeline.tsx` | board, dnd-kit sensors, optimistic move + rollback |
| `frontend/src/pages/NotFound.tsx` | catch-all |
| `frontend/src/styles/tokens.css`, `base.css` | tokens from spec 3.8, fonts, focus rings |
| `frontend/src/lib/format.ts` | money, date, short-date helpers |
| `frontend/src/lib/schema.ts` | Zod schemas mirroring the backend rules |
| `frontend/src/lib/tableParams.ts` | URL query ↔ table state |
| `frontend/src/lib/*.test.ts` | see section 4 |
| `frontend/vitest.config.ts`, `frontend/src/test/setup.ts` | Vitest with jsdom |

### Created: end-to-end

| Path | Why |
|---|---|
| `playwright.config.ts` | Chrome channel, `webServer` starts backend + frontend, test database |
| `e2e/fixtures.ts` | seed/reset per spec, page objects |
| `e2e/*.spec.ts` | see section 4 |

### Modified

| Path | Change |
|---|---|
| `docs/STATUS.md` | how to run it, what works, what is next — updated at each phase gate |
| `docs/spec.md` | only if a decision changes during the build; record it there, never silently |
| `docs/mockups/README.md` | add a line saying the chosen mockup is the visual reference for the build |
| `docs/TECH_STACK.md` | only for genuinely new libraries; the list is already decided |

No changes to `README.md` (course material) or to the mockup HTML once the visual direction is chosen — they stay as the design record.

### Structure rules (when to split, and what never gets built)

The shape is deliberately one-layer: HTTP router → service with the rule → SQLAlchemy Core. There is no repository layer, no unit-of-work, no DTO mapping layer and no DI container. Core is already the thin database layer, and a second wrapper over it would be ceremony this app never repays.

| Concern | Rule now | Split when |
|---|---|---|
| Backend modules | Flat `app/`, six routers, five services | A file passes ~300 lines, or a service is used by only one router and holds no rule |
| New feature (invoice, stock) | Add `routers/invoices.py` + `services/invoices.py` + a table in `tables.py` | Move to `app/invoices/` packages only when two or more modules exist per feature |
| `schemas.py` | One file, one model per request/response | Past ~20 models, split by resource with the router |
| Frontend folders | `pages/` (route-shaped), `components/` (data-aware), `ui/` (dumb), `lib/` (pure functions) | `components/` past ~20 files, group by the page that owns them |
| Shared frontend logic | Only when a second caller exists — the two-caller rule | Never speculatively: no `useDealActions`, no `withDataFetching` |

The one place I do spend a little now: `npm run gen:api` generates `api/generated.ts` from the FastAPI OpenAPI schema. It is one dev dependency and one script, and it removes the single most likely source of silent breakage as the API grows — hand-copied types drifting from the backend. Zod schemas stay hand-written, because the spec wants the same validation messages in the browser and the API, and generated types cannot express rules.

---

## 2. Order of work

Nine phases. Each phase ends with its tests passing and a `docs/STATUS.md` line, so the repo is runnable at every boundary.

### Phase 0 — Skeleton that starts

Root `package.json` with the six scripts, `pyproject.toml`, empty FastAPI app with `/api/health`, empty Vite app rendering one page. `npm run dev` opens both; `npm test` runs nothing yet and passes.

**Why first:** the one documented command is success criterion 1. Prove it works on Windows before there is code to debug.

### Phase 1 — Data layer and seed

Schema for the five tables with checks, indexes and foreign keys exactly as in spec 3.3. `db.py` creates and seeds on first start. `seed.py` builds the 12 / 26 / 32 / 40 dataset with dates relative to the seed day. `npm run seed` drops, recreates, prints counts.

**Gate:** `pytest backend/tests/test_seed.py` — counts, date spread, exactly two contacts and one deal without an organization, three overdue and three due follow-ups, position contiguity, foreign keys enforced.

### Phase 2 — Read API

List endpoints with `q`, `sort`, `dir`, `status`, `stage`; detail endpoints; `/api/pipeline`; `/api/dashboard`; `/api/options/*`; the shared error shape. All aggregates in SQL, inside `services/dashboard.py` and `services/pipeline.py`, so routers stay thin. `npm run gen:api` produces `frontend/src/api/generated.ts`.

**Gate:** endpoint tests against the seeded database, including the 12-month window and the "No organization" sort rule; a rerun of `gen:api` produces no diff.

### Phase 3 — Write API and the rules

Create/patch/delete for all four records, `PATCH /deals/{id}/move`, stage-change entries, contact-in-use 409, organization delete with `ON DELETE SET NULL`, contact/activity cascade. One transaction per write.

**Gate:** rule tests — probability on stage change, close date on Won/Lost, position renumbering, `follow_up_done` cleared with its date, no stage entry when the stage did not change.

**Why before any UI:** every interesting UI behaviour is a rule the backend enforces. Building the rules first means the frontend never has to guess, and the pipeline's rollback has something real to roll back from.

### Phase 4 — App shell and design tokens

Sidebar, typography, spacing, focus rings, toast host, drawer and dialog shells, brand fonts self-hosted. One page (Organizations) reading real data through TanStack Query with a TanStack Table.

**Gate:** fonts load with the network off; keyboard tab order and Escape work; Playwright smoke test loads `/organizations` with rows.

**Why here:** the visual system is settled in one page and then reused. Fixing the look after nine pages is the expensive version.

### Phase 5 — Tables and detail pages

Organizations, Contacts (with status filter), Deals (with late badge), plus the three detail pages with timelines. Add/Edit/Delete in drawers and dialogs, delete wording from decisions 5 and the contact-in-use list. Table state in the URL.

**Gate:** e2e for add/find/sort/edit/delete on each table, persistence after refresh, and both delete rules.

### Phase 6 — Pipeline board

Six columns, cards, per-column and board totals, `@dnd-kit` with pointer and keyboard sensors, one save per drop, optimistic update with rollback and toast on failure, add-deal row at the top of each column.

**Gate:** e2e drag across columns, drag within a column, drag to Won changes the close date and drops out of open totals, keyboard drag, failed save rolls back.

**Why after the tables:** a deal card links to a deal page that must already exist, and the move endpoint is already trusted by then.

### Phase 7 — Dashboard

Four tiles, Recharts line and bar over the same 12 months, stage funnel, recent activity, follow-ups with done buttons and empty-group messages. Tooltips and readable labels at 1280px.

**Gate:** each dashboard figure matches a directly queried value; marking a follow-up done removes it without a reload.

### Phase 8 — States, accessibility and resilience

Loading skeletons, empty states, no-match with clear-search, error toasts carrying the API message, focus trap verified, `prefers-reduced-motion`, 1024px layout check, console clean.

**Gate:** the acceptance walk in section 4 passes at 1280px and 1024px.

### Phase 9 — Documentation and hand-over

`docs/STATUS.md` final, `docs/spec.md` decisions updated if any changed, mockup README points at the chosen design, one fresh clone run: `npm install`, `uv sync`, `npm run dev`, `npm test`, `npm run seed`.

**Gate:** someone who has not seen the repo starts it from the docs alone.

---

## 3. Risks

| # | Risk | Likelihood | Damage | Mitigation |
|---|---|---|---|---|
| 1 | **Windows path and process pain.** `concurrently`, uv, npm workspaces and Playwright each fail differently on Windows; the repo lives under a OneDrive path with a space-free but long name. | High | Blocks phase 0 and CI-less testing | Prove `npm run dev` in phase 0 on this machine; keep all paths relative; use `npm.cmd`/`npx.cmd`; no shell-specific scripts |
| 2 | **Disk space.** Screenshot and browser installs already hit `ENOSPC` once during the mockup work. | Medium | Test runs and Playwright browsers fail mid-build | Check free space before phase 0; keep npm and Playwright caches trimmed; Playwright uses the installed Chrome via `channel: "chrome"` instead of downloading browsers |
| 3 | **Drag-and-drop is the hardest UI piece.** `@dnd-kit` ordering, optimistic state, rollback and "stays where dropped" interact badly if the local list and the server order disagree. | High | Criterion 4 fails, which is the demo centrepiece | Build the move endpoint first (phase 3) with tests; treat the board as server order plus a temporary override; refetch after every drop; one save per drop, so rollback is a single refetch |
| 4 | **Date handling drifts.** "Today" appears in lateness, the 12-month window, Won/Lost close dates, follow-ups and the seeded data. Time zones, `datetime.utcnow`, or a browser/server date mismatch cause off-by-one errors that look like logic bugs. | High | Wrong figures, flaky tests | One `today()` source in the backend; every date is a plain `YYYY-MM-DD` string; tests freeze the date; the frontend never derives a figure the API can return |
| 5 | **Money rounding.** Expected revenue is `value_cents * probability / 100` summed; integer division or per-deal rounding gives totals a few cents off, and the spec says figures must match. | Medium | Dashboard and column totals disagree with a hand sum | Round once, at display, from integer cents; sum in SQL; test with deliberately awkward values (e.g. $18,500 at 25%) |
| 6 | **Foreign-key behaviour surprises.** Organization delete must keep records, contact delete must sometimes refuse, deal delete must cascade. A missing `PRAGMA foreign_keys=ON` makes SQLite silently not enforce any of it. | Medium | Data corruption, or a delete that appears to work and orphans rows | Enable the pragma in `db.py`; assert in a test that it is on; test each delete path against the database, not just the API response |
| 7 | **Scope creep from the mockups.** The prototypes show search, avatars, menus and tables that the spec does not require (no auth, no global search, no column sorting beyond the allowlist). | Medium | Time lost on features that are "not in the MVP" | Treat mockups as visual reference only; every behaviour must trace to a spec requirement; anything extra goes into a "later" list, not the build |
| 8 | **Search and sort correctness.** Case-insensitive `LIKE` with escaped `%` and `_`, allowlists per resource, and "No organization" sorting last in both directions are each small and each easy to get subtly wrong. | Medium | Criterion 2 partly fails | Dedicated tests per rule before the UI exists; a shared `search.py` helper used by all three tables |
| 9 | **Accessibility regressions.** Focus traps, labels, focus rings and keyboard dragging are specified (R9.4, R7.8) and are the first things a custom drawer or a styled `<select>` breaks. | Medium | Spec not met; keyboard users cannot drag or close | Radix primitives rather than custom dialogs; one Playwright keyboard test per pattern; check focus visibility in the design pass |
| 10 | **Test database leaks into real data.** Playwright and pytest both need isolation, and `npm test` should not wipe the user's work. | Medium | Frustrating data loss | `DATABASE_URL` points at a temp file in tests; `webServer` sets it; a test asserts the real database path was never opened |
| 11 | **Recharts and the funnel fight the brand.** Recharts defaults are grey, gridline-heavy and not brand-shaped; the funnel is not a Recharts chart type. | Low | Dashboard looks templated, not "visually stunning" | Style via tokens from day one; hand-build the funnel with divs (no chart library needed); chart review in phase 7 against the chosen mockup |
| 12 | **The chosen mockup and the spec disagree** (e.g. mockups show a search in the top bar; the spec puts search per table). | Medium | Rework, or an inconsistent product | Decide the source of truth before phase 4: layout from the chosen mockup, behaviour from the spec; list any conflict in `docs/spec.md` and resolve it there |

---

## 4. Proof

`npm test` runs all three layers and fails if any layer fails. Each phase's gate from section 2 is a subset of this list.

### 4.1 Unit tests — backend (pytest)

Database and seed
- schema creates all five tables, checks and indexes; `PRAGMA foreign_keys` is on
- seed counts: 12 organizations, 26 contacts, 32 deals, 40 activities
- seed spread: ~8 won in 12 months, 3 lost, 18 open, 3 open and late, 3 overdue follow-ups, 3 due within 7 days
- seeded dates are relative to the seed day (run with a frozen date and assert offsets)
- positions are contiguous from 0 within every stage
- `npm run seed` on an existing database replaces data and prints counts; a failure mid-seed leaves the old data intact

Rules (`services/deals.py`)
- stage probabilities: each of the six stages sets its documented probability
- a hand-typed probability survives a field edit and is replaced on stage change
- moving within the same column changes order only, never probability or close date
- moving to Won sets close date to today; moving to Lost does the same; moving out leaves it
- a stage change writes exactly one entry reading "Moved from X to Y"; a same-stage move writes none
- move to index 0, middle and past the end (clamped); both affected columns renumber contiguously
- a failed move writes nothing (transaction test)

Derived figures
- expected revenue = sum of `value_cents * probability / 100` for open deals, rounded once for display
- open pipeline and open count exclude Won and Lost; column totals for Won and Lost show count and value only
- 12-month buckets: a win in the current month lands in the last bar; a win 12 months ago falls outside; a zero month stays zero
- funnel is a snapshot of current stage value, including Won and Lost
- late = open and `close_date < today`; a deal closing today is not late

Search, sort, delete
- search is case-insensitive and matches name and organization; `%` and `_` in a query are escaped, not wildcards
- contacts search their organization; deals search their organization, not their contact's name
- sort allowlist rejects unknown fields with 422; `dir` defaults to `asc`
- "No organization" rows sort last ascending and descending
- organization delete nulls its contacts' and deals' organization and deletes nothing else, returning the counts
- contact delete is blocked with 409 `contact_in_use` and the deal list when they are the main contact; otherwise the contact and activities go
- deal delete removes its activities and stage-change entries

Errors and validation
- every error response matches the documented envelope and code → status map
- required, length, email, stage, status, probability and value bounds are each rejected with a field message
- an activity with both `contact_id` and `deal_id`, or neither, is rejected; clearing `follow_up_on` clears `follow_up_done`
- timeline ordering: newest first by event date, ties by creation time; recent activity limited to 10
- follow-ups: overdue excludes done; upcoming is today through today + 7 inclusive

### 4.2 Unit tests — frontend (Vitest)

- `format.ts`: `$0`, `$5,000`, `$120,000`, negative and null guards; short date and ISO formatting
- `schema.ts`: each Zod schema accepts the seeded shape and rejects each documented violation with the same message the backend uses
- `tableParams.ts`: query string round-trip for `q`, `status`, `sort`, `dir`; defaults omitted; bad `dir` falls back
- `Timeline` ordering and the "read-only stage entry" rendering rule
- `StageChip` / `StatusChip` / `LateBadge` render the right label and tone for every value
- move reduction: apply a drop to a column list, and reverse it exactly for rollback

### 4.3 End-to-end (Playwright Test, installed Chrome)

One spec per area, against a freshly seeded test database.

`startup.spec.ts`
- `npm run dev` serves the app; `/` is the dashboard with sample data on every screen; no console errors or failed requests

`organizations.spec.ts`
- list loads with counts; search narrows; heading click sorts both ways; add, edit, delete each persist after refresh
- delete dialog names the record and its contact and deal counts; after delete those contacts and deals show "No organization"
- detail page lists its contacts and deals and links through

`contacts.spec.ts`
- status filter (All / Lead / Qualified / Customer) combines with search and survives a refresh
- a contact who is a main contact cannot be deleted; the dialog lists the deals; assign another contact, then delete succeeds
- contact detail shows organization and a timeline, newest first

`deals.spec.ts`
- late deal shows the badge and is not tinted
- create with a picked contact fills the organization; changing the contact updates it; it can then be cleared
- stage change from the deal page applies the new probability and writes one timeline entry
- moving to Won sets the close date to today and removes the deal from open totals
- delete removes the deal and its timeline

`activities.spec.ts`
- log a note, call and email from a contact page and a deal page; each lands on the owning record's timeline only
- edit and delete an activity with confirmation
- follow-up: set a date, mark done from the timeline and from the dashboard, confirm it leaves the panel
- clearing the follow-up date clears done

`pipeline.spec.ts`
- drag across columns: stage, probability and close date update; column and board totals change immediately; survives refresh
- drag within a column to top, middle and bottom: position survives refresh
- drop back where it started: no request, no toast
- add a deal into a column: appears at the top with that stage pre-filled
- keyboard drag: Space, arrows, Space drops, Escape cancels
- forced move failure (route interception): card animates back, toast says it was not saved, totals unchanged

`dashboard.spec.ts`
- the four tiles match values read directly from the API
- line and bar charts show 12 month labels and correct tooltip values
- funnel bars match current stage totals
- recent activity shows the 10 newest across records, stage moves worded correctly
- Won/Lost are absent from open totals; a new won deal changes revenue and deal counts on next load

`reset.spec.ts`
- make changes, run `npm run seed`, reload: sample data is back and the changes are gone

`a11y.spec.ts`
- tab reaches every nav item and control with a visible focus ring
- drawer and dialog trap focus, Escape closes, background is inert
- every form control has an accessible name; charts have text alternatives

### 4.4 Acceptance walk (manual, in Chrome)

The eight success criteria in `docs/intent.md`, done by hand at 1280px and 1024px, once by the builder and once by someone following `docs/STATUS.md` alone. Recorded as a short checklist in `docs/STATUS.md`: start, add, search, sort, edit, delete (each of the three rules), filter, drag (across, within, keyboard, failure), log and complete a follow-up, verify the dashboard changed, refresh, restart, reset.

Passing tests is necessary and not sufficient — this walk is what "done" means.

---

## 5. Traceability

Every requirement ID in `docs/spec.md` §2, mapped to the phase that delivers it. Phases are the ones in section 2: P0 skeleton, P1 schema and seed, P2 read API, P3 write API and rules, P4 shell and tokens, P5 tables and detail pages, P6 pipeline, P7 dashboard, P8 states and accessibility, P9 documentation.

58 requirements: R1.1–R1.6, R2.1–R2.6, R3.1–R3.4, R4.1–R4.6, R5.1–R5.8, R6.1–R6.6, R7.1–R7.8, R8.1–R8.9, R9.1–R9.5. Each one appears in exactly one row below.

### Data and persistence

| ID | Requirement | Phase | Delivered by | Proven by |
|---|---|---|---|---|
| R1.1 | One local SQLite file, created and seeded when absent | P1 | `db.py`, `seed.py`, startup seed | seed test on an empty file |
| R1.2 | Every write committed before the UI confirms | P3 (writes), P5–P6 (UI waits) | routers, one transaction per write, query invalidation | transaction test, persistence e2e |
| R1.3 | ISO dates, backend local date, ISO 8601 timestamps | P1–P2 | `dates.py`, `tables.py`, `services/timelines.py` | frozen-date tests |
| R1.4 | Money stored as integer cents, shown as dollars | P1 (storage), P4 (display) | `value_cents`, `Money.tsx`, `format.ts` | `format.ts` unit tests |
| R1.5 | `npm run seed` recreates the database and prints counts | P1 | `seed.py`, root `package.json` | seed test |
| R1.6 | No internet at runtime | P0, P4 | self-hosted font packages, no remote assets | offline load in `startup.spec.ts` |

### Shared table behaviour

| ID | Requirement | Phase | Delivered by | Proven by |
|---|---|---|---|---|
| R2.1 | Case-insensitive search on name and organization, done by the API | P2 | `services/search.py`, list endpoints | search and escaping tests |
| R2.2 | Heading click sorts, toggling direction, documented columns only | P2 (allowlist), P5 (UI) | `search.py`, `DataTable.tsx` | sort allowlist tests, `tableParams` tests, e2e sort |
| R2.3 | Add button and per-row Edit and Delete | P5 | three table pages, `Drawer.tsx` | one e2e per table |
| R2.4 | Delete asks first and names consequences | P3 (counts and 409), P5 (dialog) | `ConfirmDialog.tsx`, delete endpoints | delete-dialog e2e |
| R2.5 | Loading, empty, and no-match with clear-search | P8 | `DataTable.tsx`, `EmptyState.tsx` | states e2e |
| R2.6 | Failed save keeps the dialog open with the error | P5, P8 | `Drawer.tsx` error path, `ApiError` | forced-failure e2e — see gap G2 |

### Organizations

| ID | Requirement | Phase | Delivered by | Proven by |
|---|---|---|---|---|
| R3.1 | Four fields, name required | P5 | organization form, `schema.ts` | Zod and API validation tests |
| R3.2 | Five columns, name and industry sortable | P2 (sort), P5 (table) | `organizations.py`, `Organizations.tsx` | endpoint and e2e tests |
| R3.3 | Detail shows its contacts and deals, each linking | P2 (detail endpoint), P5 (page) | `OrganizationDetail.tsx` | e2e detail test |
| R3.4 | Delete keeps contacts and deals with no organization | P3 (SET NULL), P5 (wording) | delete endpoint, dialog copy | delete-keeps-records e2e |

### Contacts

| ID | Requirement | Phase | Delivered by | Proven by |
|---|---|---|---|---|
| R4.1 | Fields, organization required, status defaulting to lead | P3 (checks), P5 (form) | `contacts.py`, `schema.ts` | validation tests |
| R4.2 | Columns, status chip, name and status sortable | P2, P5 | `contacts.py`, `Contacts.tsx`, `StatusChip.tsx` | sort tests, chip unit tests |
| R4.3 | Status filter combines with search and sort | P5 | `Contacts.tsx`, `tableParams.ts` | filter e2e — conflict C1 |
| R4.4 | Detail shows organization and a timeline including stage changes | P2 (`timelines.py`), P5 | `ContactDetail.tsx`, `Timeline.tsx` | timeline ordering tests, e2e |
| R4.5 | Delete blocked while main contact, listing the deals | P3 (409 and details), P5 (dialog) | delete endpoint, `ConfirmDialog.tsx` | `contact_in_use` test, e2e |
| R4.6 | Organization-less contact editable, save requires one | P3 (validation), P5 (form) | `contacts.py`, `schema.ts` | validation test, e2e |

### Deals

| ID | Requirement | Phase | Delivered by | Proven by |
|---|---|---|---|---|
| R5.1 | Seven fields with the documented rules | P3, P5 | `deals.py`, `tables.py`, deal form | validation tests |
| R5.2 | Picking a contact fills the organization conditionally | P3 (rule), P5 (form) | `services/deals.py`, deal form | rule test, e2e |
| R5.3 | Stage probabilities; hand-typed value kept until stage changes | P3 | `services/deals.py` | probability tests |
| R5.4 | Won/Lost sets close date to today; leaving keeps it | P3 | `services/deals.py` | close-date tests |
| R5.5 | Eight columns, Late badge, documented sortable set | P2, P5 | `deals.py`, `Deals.tsx`, `LateBadge.tsx` | late rule test, e2e |
| R5.6 | Detail shows organization, contact and timeline | P2, P5 | `DealDetail.tsx` | e2e |
| R5.7 | Delete removes the deal, its activities and stage entries | P3 | cascade constraints | cascade test |
| R5.8 | Stage change from page and form, same rules as a drag | P3 (rules), P5 (stepper) | `StageStepper.tsx`, `PATCH /deals/{id}` | rule test, e2e |

### Activities

| ID | Requirement | Phase | Delivered by | Proven by |
|---|---|---|---|---|
| R6.1 | Fields, exactly one owner, follow-up rules | P3 (table check), P5 (form) | `activities.py`, `ActivityForm.tsx` | owner and follow-up tests |
| R6.2 | Added from a record page; owner fixed while editing | P3, P5 | `ActivityForm.tsx`, patch validation | e2e |
| R6.3 | Edit and delete with confirmation; clearing date clears done | P3 (rule), P5 (UI) | `activities.py`, timeline menu | unit and e2e |
| R6.4 | Timeline newest first, ties by creation time | P2 | `services/timelines.py` | ordering tests |
| R6.5 | Stage entries worded as "Moved from X to Y", read-only | P3 (write), P5 (render) | `deals.py`, `Timeline.tsx` | wording test, read-only unit test |
| R6.6 | Follow-up done from the activity, timeline and dashboard | P5, P7 | timeline menu, dashboard follow-ups | e2e |

### Pipeline

| ID | Requirement | Phase | Delivered by | Proven by |
|---|---|---|---|---|
| R7.1 | Six columns in fixed order, board and column scrolling | P6 | `Pipeline.tsx`, board CSS | e2e |
| R7.2 | Card contents and Late badge | P6 | deal card component | e2e |
| R7.3 | Board and column figures excluding Won and Lost | P2 (totals SQL), P6 (display) | `GET /pipeline`, board header | totals tests, e2e |
| R7.4 | Drag across and within columns; card stays where dropped | P3 (`/move`), P6 (dnd) | `services/deals.py`, `Pipeline.tsx` | move tests, drag e2e |
| R7.5 | New deal into a column, at the top, stage pre-filled | P3 (create), P6 (UI) | `POST /deals`, add-deal row | e2e |
| R7.6 | Contiguous positions per stage, rewritten in one transaction | P3 | `services/deals.py` | position and transaction tests |
| R7.7 | Failed move animates back with a toast | P6 | drag rollback, `Toast.tsx` | forced-failure e2e |
| R7.8 | Keyboard dragging: Space, arrows, Space, Escape | P6 | dnd-kit keyboard sensor | keyboard-drag e2e |

### Dashboard

| ID | Requirement | Phase | Delivered by | Proven by |
|---|---|---|---|---|
| R8.1 | Title, today's date, serif accent line | P7 | `Dashboard.tsx`, `PageHeader.tsx` | e2e |
| R8.2 | Four figures with labels and captions | P2 (SQL), P7 (tiles) | `GET /dashboard` | figure-parity e2e |
| R8.3 | Line chart, one point per month, zeros kept | P2 (buckets), P7 (Recharts) | `dashboard.py`, line chart | bucket boundary tests |
| R8.4 | Bar chart on the same month labels | P2, P7 | `dashboard.py`, bar chart | e2e |
| R8.5 | Six stage bars with count and expected for open stages | P2, P7 | funnel query, funnel component | funnel test, e2e |
| R8.6 | Ten newest timeline entries across records, with links | P2, P7 | `timelines.py`, recent panel | ordering and limit tests |
| R8.7 | Follow-ups split overdue and next 7 days, done button, empty messages | P2 (query), P7 (panel), P8 (empty state) | follow-ups panel | follow-up tests, e2e |
| R8.8 | Every figure computed by the API and refreshed after a change | P2 (compute), P7 (invalidation) | `queries.ts` invalidation | parity e2e |
| R8.9 | Chart tooltips with month and `$` value, readable at 1280px | P7 | chart config | e2e at 1280px |

### Look and feel

| ID | Requirement | Phase | Delivered by | Proven by |
|---|---|---|---|---|
| R9.1 | Light mode, brand palette, white panels, Midnight ink | P4 | `tokens.css` | design review in the acceptance walk |
| R9.2 | Sans for interface, mono for figures, serif for accents only | P4 | `tokens.css`, `base.css`, `Money.tsx` | offline font check, design review |
| R9.3 | No panel outlines, rounded corners, soft shadows, no gradients | P4 (build), P8 (audit) | `base.css` | design review — see gap G4 |
| R9.4 | Visible focus rings, labelled controls, focus trap, Escape | P4 (tokens), P5 (forms), P8 (audit) | Radix primitives, `:focus-visible` | `a11y.spec.ts` |
| R9.5 | Empty, loading, error and no-match states designed | P8 | `EmptyState.tsx`, skeletons, error toasts | states e2e |

### Coverage check

All 58 IDs map to a phase and a proof. Reviewing the table turned up four items the phases under-serve, plus one contradiction in the spec:

- **G1. Performance target.** Spec §3.10 wants list requests under 300ms with a few thousand rows; no phase tests it. Add a seeded-volume benchmark to P2's gate.
- **G2. Table save failure.** R2.6 is listed against P5, but the only forced-failure test in section 4.3 is the pipeline drag (R7.7). Add a route-intercepted save failure to `organizations.spec.ts` and `deals.spec.ts` before P8 closes.
- **G3. Seed output.** R1.5 says `npm run seed` prints what it did; P1 asserts counts in a test but the printed output has no proof. Check it by eye in P1 and P9.
- **G4. Visual rules.** R9.1 and R9.3 are judged by eye only, so they are the easiest to regress quietly. P8 should include an explicit token and border audit against the chosen mockup.
- **C1. Spec conflict.** R4.3 says the status filter "resets to All when the page is reopened", while §3.6 says table state including `status` lives in the URL so a filtered view survives a refresh. Resolve in `docs/spec.md` before P5 — the plan currently assumes URL state wins on refresh and resets on navigation.
