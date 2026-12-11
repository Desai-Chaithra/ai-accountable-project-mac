# Accountable MVP: spec

What the first version does and how it is built. It follows `docs/intent.md` and `docs/TECH_STACK.md`, which take priority if they disagree with anything below.

## Decisions (agreed)

1. **Funnel.** A snapshot of the total deal value currently sitting in each of the six stages, with bars scaled to the biggest stage. Not a cumulative history of every deal that passed through a stage.
2. **12-month window.** The current month plus the 11 before it, by close date, so a deal won in the current month appears in the last bar. Today is the computer's local date on the backend, which runs on the same machine as the browser.
3. **Won and Lost on the board.** They sit at the right-hand end, keep their cards, and are excluded from the board and column totals. The funnel shows them, since they are part of how value moves.
4. **Activities on a contact page.** An activity belongs to exactly one record, so a note typed on a contact's page is attached to that contact, not to one of their deals. A note about a deal is logged from the deal's page.
5. **Organization delete wording.** "Delete Acme? Its 4 contacts and 2 deals will be kept with no organization and will show 'No organization' until edited." Counts come from the API.
6. **Seeded dates are relative to today.** Sample close dates, activities and follow-ups are generated relative to the day the database is seeded, so the dashboard always shows a live-looking 12 months, a few late deals and follow-ups that are due and overdue. Seeded data otherwise never changes.
7. **Sorting with missing values.** Rows with "No organization" sort last in both directions.
8. **Fonts work offline.** Instrument Sans, Instrument Serif and JetBrains Mono are self-hosted through npm font packages, so no network request is made at runtime.
9. **Money input.** Whole US dollars only in the MVP (no cents field), shown as `$120,000`. Amounts are stored as integer cents so later work can add cents without a data migration; cents are never displayed in the MVP.
10. **One record per drag.** A drag saves once, on drop. Dropping a card back where it started saves nothing and shows no message.
11. **Chosen visual direction.** Mockup 1, "Midnight rail" (`docs/mockups/mockup-1.html`), is the visual reference: full Midnight sidebar, white panels on Sea Mist, a Sea Green line chart and a horizontal funnel. Behaviour still comes from this spec, not the mockups.
12. **Status filter state (resolves C1).** The Contacts status filter lives in the URL with the rest of the table state, so a filtered view survives a refresh and can be shared. It resets when the page is opened without that parameter (for example from the sidebar), which is the "reopened" case in R4.3.

## 1. Scope

One SPA and one local API, used by one salesperson on one computer in Google Chrome, at laptop and desktop widths (1280px and up; usable down to 1024px). Five sections: Dashboard, Organizations, Contacts, Deals, Pipeline. Four record types: Organization, Contact, Deal, Activity. Stage changes are recorded as timeline entries but are not directly editable.

## 2. Requirements

### 2.1 Data and persistence

- **R1.1** All data lives in one local SQLite file, created and seeded automatically when it does not exist.
- **R1.2** Every create, edit, delete, stage move and reorder is committed to SQLite before the UI confirms it. A browser refresh or app restart shows the same data.
- **R1.3** Dates are stored as ISO date strings (`YYYY-MM-DD`) with no time zone. Today for display, lateness and close dates is the backend machine's local date. Timestamps for creation and stage changes are stored as ISO 8601 and shown as local dates.
- **R1.4** Money is stored as integer cents and shown as US dollars with a dollar sign and thousands separators.
- **R1.5** `npm run seed` recreates the database from scratch and loads the sample data. It is safe to run at any time and prints what it did.
- **R1.6** The app needs no internet connection and makes no external requests at runtime.

### 2.2 Shared table behaviour

Applies to the Organizations, Contacts and Deals tables.

- **R2.1** A search box filters case-insensitively on the record's name and its related organization's name. Contacts search their organization; deals search their organization (not their main contact's name). Search is done by the API, not the browser.
- **R2.2** Clicking a column heading sorts by that column, toggling ascending and descending. Only documented columns are sortable.
- **R2.3** An **Add** button opens the record's form in an empty state; **Edit** and **Delete** are available on every row.
- **R2.4** Delete always asks first, naming the record and its consequences, and requires a confirming click.
- **R2.5** The table shows a loading state on first load, an empty state when there are no rows, and a "no matches" state with a clear-search action when a search returns nothing.
- **R2.6** A failed save keeps the dialog open, shows the error, and leaves the row unchanged.

### 2.3 Organizations

- **R3.1** Fields: name (required), website, industry, notes.
- **R3.2** Columns: name, industry, number of contacts, number of deals, website. Name and industry are sortable.
- **R3.3** Opening an organization shows its details and the lists of its contacts and deals, each linking to the record.
- **R3.4** Delete removes the organization and keeps its contacts and deals with no organization. Nothing else is deleted.

### 2.4 Contacts

- **R4.1** Fields: name (required), email, phone, job title, organization (required when adding or editing), status (lead, qualified or customer, default lead). Status changes only when someone edits it.
- **R4.2** Columns: name, organization, status, email, phone. Status is shown as a chip. Name and status are sortable.
- **R4.3** A status filter offers All, Lead, Qualified, Customer and combines with search and sorting. It lives in the URL, so a filtered view survives a refresh; it resets to All when the page is opened without a `status` parameter (see decision 12).
- **R4.4** Opening a contact shows their details, their organization, and a timeline of their activities and the stage changes of deals where they are the main contact, newest first.
- **R4.5** Delete is blocked when the contact is the main contact on open or closed deals. The dialog lists those deals with links so another contact can be assigned first. Otherwise the contact and their activities are deleted.
- **R4.6** A contact with no organization (after an organization delete) can be edited, but saving requires choosing an organization.

### 2.5 Deals

- **R5.1** Fields: name (required), organization (optional), main contact (required), stage (one of New, Qualified, Proposal, Negotiation, Won, Lost), value in dollars (required, zero or more), probability of close (0–100, required), close date (required).
- **R5.2** Picking a main contact fills the organization from that contact's organization, if the deal's organization is empty or still matches the previous contact's organization. The organization can then be changed or cleared.
- **R5.3** Stage probabilities: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. On creation and on every stage change the deal takes the new stage's probability. A probability typed by hand is kept until the stage changes; a move within the same column does not change it.
- **R5.4** Moving a deal to Won or Lost sets its close date to today. Moving out of Won or Lost leaves the close date as it is. Nothing else changes by itself.
- **R5.5** Columns: name, organization, main contact, stage chip, value, probability, close date, and a **Late** badge. Late means open (not Won or Lost) and close date before today. Name, value, probability and close date are sortable. Sorting by stage uses the pipeline order.
- **R5.6** Opening a deal shows its details, its organization and main contact, and a timeline of its activities and stage changes, newest first.
- **R5.7** Delete removes the deal with its activities and stage-change entries.
- **R5.8** A stage can be changed from the deal's page and from its edit form, with the same rules as a drag.

### 2.6 Activities

- **R6.1** Fields: type (note, call or email), exactly one contact or deal it belongs to, description (required), date it happened (defaults to today), follow-up date (optional), follow-up done (only when a follow-up date is set, default not done).
- **R6.2** Activities are added from a contact's page or a deal's page. The owner is the record whose page it is and cannot be changed while editing.
- **R6.3** Every activity can be edited and deleted, with a confirming dialog for delete. Clearing the follow-up date also clears its done flag.
- **R6.4** Timeline entries are newest first: activities ordered by their happened date, stage changes by when they happened. Ties break by creation time, newest first.
- **R6.5** A stage change writes one entry reading "Moved from Proposal to Negotiation", or "Moved from New to Won" for a first move. These entries are read-only and are never written by hand.
- **R6.6** Marking a follow-up done is available from the activity, the record's timeline and the dashboard.

### 2.7 Pipeline

- **R7.1** Six columns in fixed order: New, Qualified, Proposal, Negotiation, Won, Lost. The board scrolls horizontally if needed and each column scrolls on its own when long.
- **R7.2** Each card shows name, organization, main contact, value, probability and close date, with a **Late** badge for late open deals.
- **R7.3** Above the board: open pipeline value, open expected revenue and open deal count, excluding Won and Lost. Each column header shows its deal count, total value and, for open stages, expected revenue. Won and Lost show count and total value only. Figures update immediately when a card moves.
- **R7.4** Dragging a card to another column changes its stage and applies R5.3 and R5.4. Dragging within a column changes its order. The card stays exactly where it was dropped, including at the top or bottom.
- **R7.5** A new deal can be added into a column, at the top, with that column's stage pre-filled.
- **R7.6** Card order is stored in the database as an integer position per stage, kept contiguous from 0. A move rewrites the affected column's order in one transaction.
- **R7.7** If a move cannot be saved, the card animates back to its old column and position, and a toast says it was not saved.
- **R7.8** Keyboard dragging is supported: focus a card, press Space, use arrow keys, press Space to drop, Escape to cancel.

### 2.8 Dashboard

- **R8.1** Header: "Dashboard", today's date, and a short Instrument Serif line such as "Your pipeline at a glance".
- **R8.2** Four figures, each with a label and a small caption: revenue won in the last 12 months, deals won in the last 12 months, open pipeline value, open expected revenue. Expected revenue is each open deal's value times its probability, summed.
- **R8.3** Line chart: revenue won per month for the 12-month window, one point per month, months with no wins showing zero.
- **R8.4** Bar chart: deals won per month over the same window, using the same month labels.
- **R8.5** Pipeline visual: six stage bars showing the value currently in each stage, with the count and expected revenue for open stages.
- **R8.6** Recent activity: the 10 newest timeline entries across all records, each with its record link, type, short description and date. Stage changes appear as "Moved from Proposal to Negotiation" with the deal name.
- **R8.7** Follow-ups panel: activities with an open follow-up, split into **Overdue** (date before today) and **Next 7 days** (today through today plus 7), each with a done button, the record link and the due date. Empty groups are shown as a short message, not hidden entirely.
- **R8.8** Every figure is computed by the API from the database on load. Any create, edit, delete or stage move refreshes the dashboard the next time it is shown or immediately when it is the current page.
- **R8.9** Charts have hover tooltips with the month and `$` value, and readable labels at 1280px.

### 2.9 Look and feel

- **R9.1** Light mode only, following the brand skill: page `#F0F4F5`, white panels, Midnight ink, Sea Green primary, Marigold, Coral, Cerulean and Raspberry as accents.
- **R9.2** Instrument Sans for interface text and headings, JetBrains Mono for all figures and dates, Instrument Serif for short accent lines only.
- **R9.3** No outlines around panels; rounded corners and soft shadows separate surfaces. No single-edge borders, no gradient-heavy fills.
- **R9.4** Every interactive element has a visible focus ring, every form control has a label, dialogs trap focus and close on Escape.
- **R9.5** Empty, loading, error and no-match states are designed, not raw text.

## 3. Design

### 3.1 Architecture

```
Chrome  ->  React SPA (Vite, port 5173)
                |  JSON over /api (Vite dev proxy)
                v
            FastAPI (uvicorn, port 8000)  ->  SQLite file (backend/data/accountable.db)
```

- One repository, `frontend/` as an npm workspace. `npm run dev` starts uvicorn and Vite together with `concurrently`; the Vite proxy sends `/api` to port 8000 so the browser sees one origin.
- The backend is the only writer. The frontend never computes a figure that the dashboard shows; it renders what the API returns.
- No authentication, no sessions, no background jobs, no notifications.

### 3.2 Repository layout

```
package.json                 scripts: dev, test, seed, build, lint
backend/
  pyproject.toml             already at repo root per TECH_STACK; app config here
  app/
    main.py                  FastAPI app, CORS, routers, startup seed
    db.py                    engine, connection, schema creation
    schema.py                SQLAlchemy Core tables
    seed.py                  sample data, used by startup and `npm run seed`
    routers/
      dashboard.py  organizations.py  contacts.py  deals.py  activities.py  options.py
    services/
      deals.py               stage rules, positions, totals
      timelines.py           activity + stage-change unions
    schemas.py               Pydantic request/response models
  tests/                     pytest
frontend/
  src/
    main.tsx  App.tsx  routes.tsx
    api/                     client.ts, types.ts, queries.ts
    components/              DataTable, Drawer, ConfirmDialog, StageChip, StatusChip,
                             Money, Timeline, ActivityForm, EmptyState, Toast, PageHeader
    pages/                   Dashboard, Organizations, OrganizationDetail, Contacts,
                             ContactDetail, Deals, DealDetail, Pipeline, NotFound
    styles/                  tokens.css, base.css
  e2e/                       Playwright specs and fixtures
docs/
```

### 3.3 Data model

Five tables, all with `id INTEGER PRIMARY KEY`, `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL` where noted.

**organizations**

| column | type | rules |
|---|---|---|
| name | TEXT | required, trimmed, 1–200 chars |
| website | TEXT | optional, 0–300 chars, shown as a link when it looks like a URL |
| industry | TEXT | optional, 0–100 chars |
| notes | TEXT | optional, up to 5000 chars |

**contacts**

| column | type | rules |
|---|---|---|
| name | TEXT | required, 1–200 chars |
| email | TEXT | optional, basic `x@y.z` check |
| phone | TEXT | optional |
| job_title | TEXT | optional |
| organization_id | INTEGER | nullable FK → organizations, `ON DELETE SET NULL` |
| status | TEXT | required, check in (`lead`, `qualified`, `customer`), default `lead` |

**deals**

| column | type | rules |
|---|---|---|
| name | TEXT | required, 1–200 chars |
| organization_id | INTEGER | nullable FK → organizations, `ON DELETE SET NULL` |
| main_contact_id | INTEGER | required FK → contacts, `ON DELETE RESTRICT` |
| stage | TEXT | required, check in the six stages |
| value_cents | INTEGER | required, `>= 0` |
| probability | INTEGER | required, 0–100 |
| close_date | TEXT | required, `YYYY-MM-DD` |
| position | INTEGER | required, `>= 0`; contiguous within a stage |

Indexes: `(stage, position)`, `main_contact_id`, `organization_id`. The `RESTRICT` foreign key is a backstop; the API checks first so it can return the blocking deal list.

**activities**

| column | type | rules |
|---|---|---|
| type | TEXT | required, check in (`note`, `call`, `email`) |
| contact_id | INTEGER | nullable FK → contacts, `ON DELETE CASCADE` |
| deal_id | INTEGER | nullable FK → deals, `ON DELETE CASCADE` |
| description | TEXT | required, 1–2000 chars |
| occurred_on | TEXT | required, `YYYY-MM-DD` |
| follow_up_on | TEXT | nullable, `YYYY-MM-DD` |
| follow_up_done | INTEGER | required, 0 or 1, default 0 |

Table check: exactly one of `contact_id` and `deal_id` is set. If `follow_up_on` is null, `follow_up_done` is forced to 0.

**deal_stage_changes**

| column | type | rules |
|---|---|---|
| deal_id | INTEGER | required FK → deals, `ON DELETE CASCADE` |
| from_stage | TEXT | nullable; null only for the creation entry |
| to_stage | TEXT | required |
| changed_at | TEXT | required, ISO 8601 timestamp |

A move that does not change the stage writes no entry. Editing a deal's fields without changing its stage writes no entry. The seeded data includes plausible creation entries and stage history for the deals that have history.

### 3.4 Derived rules

- **Late deal:** stage not in (Won, Lost) and `close_date < today`.
- **Expected revenue:** `value_cents * probability / 100`, summed, for open deals only.
- **Monthly bucket:** month of `close_date` for Won deals, over the 12 months ending with the current month.
- **Funnel/pipeline bar:** sum of `value_cents` of deals currently in each stage, all six stages.
- **Recent activity:** union of activities and stage changes, newest first by event date then creation time, limited to 10.
- **Follow-ups:** `follow_up_on` not null and `follow_up_done = 0`; overdue if before today, upcoming if from today through today + 7.

### 3.5 API

Base path `/api`. JSON in, JSON out. Errors share one shape:

```json
{ "error": { "code": "validation_error", "message": "Check the highlighted fields.",
  "fields": { "name": "A name is required." }, "details": null } }
```

Codes: `validation_error` (422), `not_found` (404), `contact_in_use` (409, `details.deals` holds id and name), `conflict` (409), `server_error` (500).

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | liveness |
| GET | `/dashboard` | all dashboard figures in one response |
| GET | `/organizations` | list; `q`, `sort`, `dir` |
| POST | `/organizations` | create |
| GET | `/organizations/{id}` | detail plus its contacts and deals (summary rows) |
| PATCH | `/organizations/{id}` | partial update |
| DELETE | `/organizations/{id}` | delete, keeps contacts and deals; returns counts affected |
| GET | `/contacts` | list; `q`, `status`, `sort`, `dir` |
| POST | `/contacts` | create |
| GET | `/contacts/{id}` | detail, organization, timeline |
| PATCH | `/contacts/{id}` | partial update |
| DELETE | `/contacts/{id}` | delete, or 409 `contact_in_use` |
| GET | `/deals` | list; `q`, `stage`, `sort`, `dir` |
| POST | `/deals` | create at a given stage, appended position 0 |
| GET | `/deals/{id}` | detail, organization, main contact, timeline |
| PATCH | `/deals/{id}` | update fields or stage, applying stage rules |
| PATCH | `/deals/{id}/move` | `{ "stage": "...", "index": 0 }`, drag and drop only |
| DELETE | `/deals/{id}` | delete with activities and stage changes |
| GET | `/pipeline` | six columns with ordered cards and per-column and board totals |
| POST | `/activities` | create with `contact_id` or `deal_id` |
| PATCH | `/activities/{id}` | update, including follow-up done |
| DELETE | `/activities/{id}` | delete |
| GET | `/options/organizations` | id, name for selects |
| GET | `/options/contacts` | id, name, organization id and name for selects |

`sort` accepts an allowlist per resource (`name`, `industry`, `status`, `value_cents`, `probability`, `close_date`, `stage`); anything else is a 422. `dir` is `asc` or `desc`, default `asc`. Searches use `LIKE` with escaped wildcards, case-insensitively.

The move endpoint is idempotent for the same end state: it reads the deal, removes it from its old column order, inserts it at `index` in the target column (clamped to the column length), applies stage rules if the stage changed, renumbers both affected columns, and writes the stage-change entry in the same transaction. It returns the updated deal plus the two columns' new totals, and the client refetches the board afterwards to confirm.

### 3.6 Frontend structure

Routes:

| path | page |
|---|---|
| `/` | Dashboard |
| `/organizations` | Organizations table |
| `/organizations/:id` | Organization detail |
| `/contacts` | Contacts table with status filter |
| `/contacts/:id` | Contact detail with timeline |
| `/deals` | Deals table |
| `/deals/:id` | Deal detail with timeline |
| `/pipeline` | Pipeline board |
| `*` | NotFound |

State:

- **TanStack Query** for every server read and mutation. Query keys are `['organizations', params]`, `['contacts', params]`, `['deals', params]`, `['pipeline']`, `['dashboard']`, `['organization', id]`, and so on.
- A mutation invalidates the lists, the detail it touched, `pipeline` and `dashboard`. No global client store is needed.
- Table state (`q`, `status`, `sort`, `dir`) lives in the URL query string so a filtered view survives a refresh and can be shared.
- Form state uses React Hook Form with a Zod schema per record; the same messages come from the backend for server-side rules.
- A single toast host shows success and failure messages, with an error toast that includes the API's message.

Libraries: **TanStack Table** for tables (sorting and filtering UI, server-side data), **Recharts** for charts, **@dnd-kit** for the board, **React Hook Form** and **Zod** for forms, **React Router** for routes, **TanStack Query** for data, **Radix UI** primitives for dialog, popover, select and toast.

### 3.7 Screens

**App shell.** Fixed left sidebar 232px wide in Midnight `#073B4C`, Sea Mist text, product mark "Accountable" at the top in Instrument Sans 600, five nav items with simple line icons. The active item is a Sea Green pill with Midnight text. Bottom of the sidebar shows today's date in JetBrains Mono. Main area scrolls; page header holds the title, a one-line description and the primary action on the right.

**Organizations.** Header with Add organization. Table columns: name (with industry beneath in muted text), industry, contacts count, deals count, website. Rows click through to the detail. The Add/Edit drawer has the four fields, notes as a textarea. The detail page has a title row with website and industry chips, notes panel, then Contacts and Deals panels with compact tables.

**Contacts.** Header with Add contact and a segmented status filter (All, Lead, Qualified, Customer). Table columns: name (job title beneath), organization link or "No organization", status chip, email, phone. Detail page: name and status chip, contact details in a panel, organization panel with a link, then Timeline with an Add activity button.

**Deals.** Header with Add deal. Table columns: name, organization, main contact, stage chip, value (right-aligned, mono), probability, close date, Late badge. Late rows get a Raspberry dot before the close date and no row tint, to keep the table calm. Detail page: name and stage chip, a stage control (segmented six-stage stepper, click to change, same rules as a drag), key figures in a row of small tiles (value, probability, close date, organization, main contact), then Timeline.

**Pipeline.** Board header shows three figures: Open pipeline, Expected, Open deals. Six columns with stage name, count and value in the header; open columns also show expected. Cards are white on the page background, rounded 12px, with the deal name in 15px 600, organization and contact lines muted, value in mono 600 at the bottom left and close date bottom right. Late cards show a Raspberry "Late" chip in the corner. Won cards use a Sea Green left accent dot, Lost cards a muted Raspberry dot; no full-card color. A faint dashed drop zone marks the insertion point while dragging. A "+ Add deal" row sits at the top of each column.

**Dashboard.** Grid, 24px gaps:

```
[ Revenue won ] [ Deals won ] [ Open pipeline ] [ Expected revenue ]    4 tiles
[ Revenue won per month (line, 2/3) ]        [ Pipeline by stage (1/3) ]
[ Deals won per month (bar, 1/3) ] [ Recent activity (1/3) ] [ Follow-ups (1/3) ]
```

Tiles use white panels, a small label in 12px uppercase-tracked text, the figure in JetBrains Mono 32px, and a caption in muted 12px. The line chart is Sea Green with a soft Sea Green area fill at 8% opacity, no dots except on hover; the bar chart is Marigold with 6px rounded tops; the pipeline visual is horizontal bars using Sea Green, Marigold, Coral, Cerulean, deep green for Won and Raspberry for Lost, each with value and count. Recent activity is a list with a small type icon, text and right-aligned mono date. Follow-ups use two labelled groups, overdue dates in Raspberry.

**Activities and timelines.** The Add/Edit activity drawer: type segmented control, description textarea, date fields, a follow-up switch that reveals the date and done controls. Timeline items: a 32px icon disc (note, call, email, or a stage arrow), the text, the record name, and the date on the right in mono. Stage-change items are not editable. Each activity has an inline menu for Edit, Delete and Mark follow-up done.

**Dialogs and drawers.** Forms open in a 480px right drawer with a sticky footer (Cancel, Save). Delete and other blocking messages use a centered dialog with a Raspberry confirm button for destructive actions. Focus moves into the drawer or dialog, Escape closes, and the background is inert.

### 3.8 Visual system

Tokens in `styles/tokens.css`:

- Surfaces: page `#F0F4F5`, panel `#FFFFFF`, raised `#FFFFFF`, sidebar `#073B4C`, hairline `#E6EDEF`.
- Ink: primary `#073B4C`, secondary `#4A6670`, on dark `#CDD8DB`, muted `#7C9199`.
- Accents: Sea Green `#06D6A0` (text-safe `#058264`), Marigold `#FFC145` (text-safe `#A8730A`), Coral `#F78C6B` (text-safe `#C2542F`), Cerulean `#118AB2`, Raspberry `#EF476F`.
- Radii: panels 16px, cards 12px, controls 8px, chips 999px.
- Shadow: `0 1px 2px rgba(7,59,76,.06), 0 10px 28px rgba(7,59,76,.06)` for panels and cards; hover lifts 1px.
- Type scale: 12 / 13 / 14 / 16 / 20 / 26 / 32px. Body 14px, line height 1.5. Headings 600. Figures mono 600 with tabular numerals.
- Space: 4px base; page padding 32px; panel padding 20–24px; grid gap 24px.
- Motion: 120ms ease for hover, 180ms for drawers and card drops, 240ms for chart draw-in on first load. Respect `prefers-reduced-motion`.

Stage colors: New Cerulean, Qualified Sea Green, Proposal Marigold, Negotiation Coral, Won `#058264`, Lost Raspberry. Chips use a 14% tint of the color with the text-safe color; never white text on Sea Green or Marigold.

Charts: no gridline clutter (horizontal hairline grid only), axis text 12px muted, tooltip as a white card with shadow, values always with `$`. Totals and money inside cards and tables use JetBrains Mono.

### 3.9 Sample data

Seeded on first start and by `npm run seed`, with dates relative to today:

- 12 organizations across technology, finance, healthcare, retail, manufacturing, logistics and professional services, with believable names and websites, two of them with notes.
- 26 contacts spread over all three statuses and most organizations, two contacts with no organization so the "No organization" state is visible. Real-looking names, company email addresses, phone numbers and job titles.
- 32 deals, $5,000–$150,000, across all six stages: about 8 won in the last 12 months, 3 lost, 18 open with close dates spread over the next 5 months, and 3 open deals past their close date. Every deal has a main contact; one open deal has no organization.
- 40 activities of all three types, with 3 overdue follow-ups and 3 due within 7 days, and several already-done follow-ups for context.
- Stage history for the won, lost and later-stage deals, so timelines and the dashboard's recent activity have realistic depth.

Seed inserts run in one transaction, so a failure leaves the old database untouched. `npm run seed` prints the record counts when done.

### 3.10 Performance and reliability

- Server-side search and sorting; indexes on the columns used for filtering and joins. Target under 300ms for a list request with a few thousand rows in each table.
- Dashboard aggregates run in SQL, not in Python loops over rows.
- Tables render without virtualization at these volumes; columns and search stay responsive.
- No retries that could duplicate a write. A failed write shows an error and leaves the UI matching the database.
- A single global FastAPI exception handler turns unhandled errors into the standard error shape and logs the traceback to the console.

## 4. Not in the MVP

Sign-in and user accounts, several users, dark mode, phone layouts, AI features, email/calendar/phone integrations, other currencies, reports beyond the dashboard, tags and custom fields, configurable stages, import and export, pagination controls, bulk actions, notifications, and a record of who changed what.

## 5. Acceptance

The MVP is done when every requirement above holds and the eight success criteria in `docs/intent.md` have been walked through by hand in Chrome at 1280px and 1024px, with no console errors. Automated proof: Vitest unit tests for formatting, filters and form rules; pytest for rules and endpoints; Playwright tests against a test database for the five sections, the delete rules, persistence after refresh, pipeline dragging, dashboard figures and the reset command. `npm test` runs all three.
