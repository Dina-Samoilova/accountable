# Architecture

How the app is built and run: the stack, settings, folders, database, hosting, shared API rules, "today", and performance. Each area's own tables and routes are in its file.

## R7. Running and data

- R7.1 `npm run dev` starts the backend and frontend and prints the address to open. It works on Mac, Linux and Windows (only Windows has been checked). It needs an internet connection, for Supabase. The tests run without one.
- R7.2 The data is in Postgres on Supabase. The app on Render and the app on your own computer use the same database, so a change made in one shows in the other.
- R7.3 `npm run seed` replaces everything in the database with the sample data. `npm run seed -- --large` fills it to the sizes in R8. Both first name the database and its host, never the password, warn that everyone's records will be wiped, and ask the person to type `wipe`. Any other answer, or no answer, stops with nothing changed.
- R7.4 Fonts are installed as npm packages (Fontsource), so no page loads a font from another site.
- R7.5 Alembic migrations run when the app starts, before it answers any request. A failed migration stops the app from starting and leaves the database as it was.
- R7.6 The sample data is added once, on the first start against an empty database, together with the tables. If the team later deletes every record, a restart doesn't bring the sample data back.
- R7.7 Two copies of the app starting at once take turns, so migrations and the sample data are never applied twice.
- R7.8 `npm run build` then `npm start` runs the app the way Render does: one server, with the built frontend and the API on the same address.

## R8. Performance

With about 1,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities:

- R8.1 Lists load in under 1 second, and search and sort respond in under 100 ms.
- R8.2 Record pages and timelines load in under 500 ms.
- R8.3 The dashboard loads in under 1 second.
- R8.4 Dragging on the pipeline stays smooth and the totals update at once.

The automated checks measure the backend with SQLite on your own computer. Against Supabase, the distance to the database adds to these times. On Render's free plan the app sleeps after 15 minutes without a visit, and the next visit waits about a minute while it wakes. R8 doesn't cover that wait.

## Today

- R3.7 "Today" is the date in the browser's time zone. The frontend sends it with each request in the `X-Client-Date` header (`2026-12-04`), and the backend uses it for everything that depends on today: close dates on Won or Lost, late deals, overdue follow-ups and the dashboard months. If the header is missing or invalid, the backend uses the UTC date. The backend runs in UTC and stores every timestamp in UTC.

## Architecture

On Render, and with `npm start`:

```
browser  ──>  FastAPI (the built frontend and /api)  ──>  Postgres (Supabase)
browser  ──>  Supabase Auth (sign-in only)
```

With `npm run dev`:

```
browser  ──>  Vite dev server (frontend/, port 5173)  ──/api proxy──>  FastAPI (backend/, port 8000)  ──>  Postgres (Supabase)
browser  ──>  Supabase Auth (sign-in only)
```

The browser never reads or writes records through Supabase. They only pass through the API.

- **Frontend:** React, TypeScript, Vite. Libraries:
  - React Router for pages.
  - TanStack Query for fetching and caching. Each change invalidates the queries it affects (`invalidateAfter` in `api/keys.ts`), so the dashboard and lists are always current.
  - TanStack Table for the lists, with TanStack Virtual for long tables.
  - dnd-kit for the pipeline.
  - Recharts for the charts.
  - Radix UI primitives for dialogs, dropdowns, popovers and tooltips.
  - React Hook Form with Zod for forms.
  - date-fns for dates.
  - lucide-react for icons.
  - sonner for short confirmations ("Deal saved").
  - supabase-js for sign-in and the session only.
  - Fontsource for Instrument Sans, Instrument Serif and JetBrains Mono.
- **Backend:** FastAPI, SQLAlchemy Core (no raw SQL, no ORM models), Pydantic for request and response shapes, uvicorn. Alembic runs the migrations. Writes happen one at a time on both databases: a write transaction starts with `BEGIN IMMEDIATE` on SQLite and takes one common lock on Postgres (`pg_advisory_xact_lock`), so two people saving or dragging at once can't mix up card positions or get past a duplicate check. Reads don't wait, and each request reads the data as it was at one moment. Everything specific to one database lives in `backend/core/db.py` and the migrations.
- **Root scripts:**
  - `npm run dev` uses `concurrently` to start `uv run uvicorn backend.main:app --reload --port 8000` and `vite`, and prints the address to open.
  - `npm run dev:test` starts the app on ports 8002 and 5175 with the sample data in a temporary SQLite file and a stand-in for Supabase sign-in, for the ui-check agent (see `testing.md`).
  - `npm run build` builds the frontend into `frontend/dist`, and `npm start` runs the backend, which serves it.
  - `npm run seed` runs `uv run python -m backend.seed`.
  - `npm run types` writes the backend's OpenAPI schema to `frontend/src/api/openapi.json` and generates `schema.d.ts` from it, so the frontend's types follow the backend. Run it whenever `backend/crm/schemas.py` changes. A pytest test fails if they are out of date.
  - `npm run test:postgres` runs the backend tests against the Postgres named in `ACCOUNTABLE_TEST_POSTGRES`. CI uses it (see `testing.md`).
  - `npm test` runs pytest, Vitest and Playwright in turn and fails if any fails.
- **Test database:** set by the `ACCOUNTABLE_DB` environment variable. It names a temporary SQLite file and wins over `DATABASE_URL`, so the tests never touch Supabase, whatever is in `.env`. The end-to-end tests also set `ACCOUNTABLE_E2E=1`, which adds `POST /api/_test/reset` and the stand-in sign-in, which exist in no other run. With `ACCOUNTABLE_E2E=1` the app refuses to start on anything but SQLite. The Playwright servers use ports 8001 and 5174.

## Settings

| Setting | What it is |
|---|---|
| `DATABASE_URL` | The Postgres connection string, with its password. Secret |
| `SUPABASE_URL` | The Supabase project's address |
| `SUPABASE_PUBLISHABLE_KEY` | The key the browser uses to sign in. Public by design |

On your own computer they are in `.env`, which git ignores. `.env.example` lists the names without values. On Render they are entered in its dashboard. If one is missing, the app stops at start with a message that names it. It never falls back to a local database.

The browser gets the address and the publishable key from `GET /api/config` when the page loads, so the built frontend has no settings in it. `DATABASE_URL` never leaves the backend.

## Supabase project

Set up once, by hand, in Supabase's dashboard:

- Email and password sign-in is on, and new sign-ups are off (R10.2).
- `DATABASE_URL` uses the session pooler (port 5432). Supabase's direct address needs IPv6, which Render doesn't support. The connection is encrypted: the app asks for it unless the address already says how.
- The Data API is off. The app doesn't use it.

The migrations also turn on row level security, with no policies, for every table in Postgres, including Alembic's own. The publishable key is public, so without this anyone could read the tables through the Data API if it were ever turned on. The backend connects as the tables' owner, so its own access doesn't change. This is the one place that uses raw SQL, because SQLAlchemy has no other way to write it.

On the free plan, Supabase pauses a project after about a week with little activity. Accountable then doesn't work until someone resumes the project in the dashboard.

## Render

`render.yaml` describes one web service on the free plan. It deploys `main` once CI has passed, builds the frontend, starts the backend with `npm start` on the port Render gives it, and uses `GET /api/health` as the health check. The three settings are listed there by name only, with their values entered in Render. The app answers over HTTPS at its onrender.com address.

FastAPI serves the files in `frontend/dist`. Any address outside `/api` that isn't a file gets `index.html`, so reloading a record page works. An unknown address under `/api` is a `404` in JSON.

## Folders

Code is split into a shared layer and one folder per product area. Today there is one area, `crm`. Later areas (such as invoicing) get their own folders beside it. Three rules:

1. Shared code never imports from a product area: `backend/core/` never imports from `crm/`, and `frontend/src/{components,lib,api}` never import from `crm/`.
2. Each resource lives in one place. In the backend, one module holds its routes and its logic, written as plain functions that take a connection (and `today` where needed). In the frontend, one folder holds its pages, form, hooks and pure logic.
3. No abstractions until there is repetition to justify them: no repository classes, no base CRUD class, no service interfaces.

`backend/crm/` never reads the clock. `backend/core/today.py` is the only place the backend works out "today".

```
backend/
  main.py          FastAPI app, includes each module's router, startup migrations and seeding
  serve.py         what npm start runs
  testing.py       the reset route and stand-in sign-in, only with ACCOUNTABLE_E2E=1
  seed.py          sample data (and --large)
  core/            settings, db (engine, metadata, transaction), auth (checking the token,
                   names and initials), schemas, frontend (serves the built files), errors, today
  migrations/      Alembic migrations
  crm/             tables, schemas, rules, and one module per resource holding its
                   routes and functions: organizations, contacts, deals, activities,
                   timeline, pipeline, dashboard, search
  tests/
frontend/src/
  app/             entry, routes, rail, top bar, user menu, sign-in screen, query client
  api/             fetch client, query keys, types generated from the backend's OpenAPI
  components/      shared brand UI: Button, Dialog, DataTable, form fields
  lib/             format.ts (money, dates), dates.ts (today), search.ts, theme.ts (read, save and apply the mode)
  styles/          tokens.css (light and dark values), global styles
  crm/             one folder per section (organizations, contacts, deals,
                   activities, pipeline, dashboard, search) with its pages, form, hooks and logic
e2e/
shared/            validation-cases.json, checked by both pytest and Vitest
render.yaml        the Render web service
```

## Data model

All tables have `id` (integer primary key), `created_at` and `updated_at` (UTC timestamps), and `created_by` and `updated_by` (R11 in `sign-in.md`).

Ids and deal values are 64-bit integers in Postgres, so the limits in R2.4 and R2.6 hold and dashboard totals can't overflow.

Foreign keys: `ON DELETE SET NULL` for organization and main contact links, `CASCADE` for activities. The delete functions do these changes themselves so the automatic entries get written; the foreign keys are a safety net.

Indexes: every foreign key, `activities(date)`, `activities(follow_up_date, done)`, `deals(stage, position)`, `deals(close_date)`.

## API

JSON under `/api`. Every request from the frontend carries the `X-Client-Date` header (R3.7) and the sign-in token (R10), added in one place in `frontend/src/api/`. Errors return `401` without a valid token, `422` with `{"errors": {"field": "message"}}` for rule failures, `409` with the existing record's id and name for duplicates, `403` for changes to automatic entries, and `404` for missing records.

| Method and path | Purpose |
|---|---|
| `GET /api/health` | Health check, open to everyone |

The lists return every row with only the columns the table shows. Searching and sorting happen in the browser, which stays well within R8 at 5,000 rows. Timelines page on the server because they can grow long. The search box in the top bar searches on the server (`search.md`), so it doesn't load the lists.

The frontend fetches a list or record again when its page is opened, if its copy is more than 30 seconds old. A page left open doesn't show other people's changes until it is opened again or reloaded.
