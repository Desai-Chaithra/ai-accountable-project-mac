This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in a local SQLite database file, using SQLAlchemy Core with no raw SQL, and fills it with the sample data when the database is new.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

The libraries chosen for the MVP:

- **Routing:** React Router
- **Server state:** TanStack Query
- **Data tables:** TanStack Table, with search and sorting done by the backend
- **Charts:** Recharts
- **Drag and drop:** @dnd-kit, with a keyboard sensor
- **Forms:** React Hook Form with Zod schemas
- **Accessible primitives:** Radix UI, for dialogs, drawers, selects and toasts
- **Fonts:** Instrument Sans, Instrument Serif and JetBrains Mono, self-hosted from npm font packages so the app needs no internet connection at runtime

Data conventions the backend follows:

- Dates are ISO date strings (`YYYY-MM-DD`), compared using the computer's local date; timestamps are ISO 8601
- Money is stored as integer cents and shown as US dollars with a dollar sign and thousands separators
- Search, filtering and sorting happen in SQL, not in the browser

The ten agreed MVP decisions that shape the build, from `docs/spec.md`:

1. **Funnel:** a snapshot of the total deal value currently in each of the six stages, scaled to the biggest stage, not cumulative stage history.
2. **12-month window:** the current month plus the 11 before it, by close date, using the computer's local date.
3. **Won and Lost:** cards stay on the board at the right-hand end, are excluded from board and column totals, and appear in the funnel.
4. **Activities:** each belongs to exactly one record; one logged from a contact's page attaches to the contact, not a deal.
5. **Organization delete:** its contacts and deals are kept with no organization, and the confirmation names how many of each.
6. **Seed data:** dates are generated relative to the day the database is seeded, so the dashboard always looks live.
7. **Sorting:** rows with "No organization" sort last in both directions.
8. **Fonts:** the three brand fonts are self-hosted from npm packages, so no network request is made at runtime.
9. **Money:** whole-dollar entry and display, stored as integer cents, never showing cents in the MVP.
10. **Dragging:** one save per drop, and none when a card is dropped where it started.

For now it runs locally. Later, Supabase will provide sign-in and the database, and the app will be deployed to Render.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the database to the sample data

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data.
