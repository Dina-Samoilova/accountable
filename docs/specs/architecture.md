# Architecture

How the app is built and run: the stack, folders, shared data and API rules, "today", and performance. Each area's own tables and routes are in its file.

## R7. Running and data

- R7.1 `npm run dev` starts the backend and frontend and prints the address to open. It works on Mac, Linux and Windows (only Windows has been checked) and needs no internet after install.
- R7.2 The database is a SQLite file at `data/accountable.db`. A new or missing database is filled with the sample data on start.
- R7.3 `npm run seed` resets the database to the sample data. `npm run seed -- --large` fills it to the sizes in R8.
- R7.4 Fonts are installed as npm packages (Fontsource), so the app works offline.
- R7.5 There are no migrations. If a table changes, `npm run seed` rebuilds the database.

## R8. Performance

With about 1,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities:

- R8.1 Lists load in under 1 second, and search and sort respond in under 100 ms.
- R8.2 Record pages and timelines load in under 500 ms.
- R8.3 The dashboard loads in under 1 second.
- R8.4 Dragging on the pipeline stays smooth and the totals update at once.

## Today

- R3.7 "Today" is the date in the browser's time zone. The frontend sends it with each request in the `X-Client-Date` header (`2026-12-04`), and the backend uses it for everything that depends on today: close dates on Won or Lost, late deals, overdue follow-ups and the dashboard months. If the header is missing or invalid, the backend uses the UTC date. The backend runs in UTC and stores every timestamp in UTC.

## Architecture

```
browser  ──>  Vite dev server (frontend/, port 5173)  ──/api proxy──>  FastAPI (backend/, port 8000)  ──>  SQLite (data/accountable.db)
```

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
  - Fontsource for Instrument Sans, Instrument Serif and JetBrains Mono.
- **Backend:** FastAPI, SQLAlchemy Core (no raw SQL, no ORM models), Pydantic for request and response shapes, uvicorn. Every transaction starts with `BEGIN IMMEDIATE`, so overlapping writes wait for each other instead of failing with "database is locked". All SQLite-specific settings live in `backend/core/db.py`.
- **Root scripts:**
  - `npm run dev` uses `concurrently` to start `uv run uvicorn backend.main:app --reload --port 8000` and `vite`, and prints the address to open.
  - `npm run seed` runs `uv run python -m backend.seed`.
  - `npm run types` writes the backend's OpenAPI schema to `frontend/src/api/openapi.json` and generates `schema.d.ts` from it, so the frontend's types follow the backend. Run it whenever `backend/crm/schemas.py` changes. A pytest test fails if they are out of date.
  - `npm test` runs pytest, Vitest and Playwright in turn and fails if any fails.
- **Test database:** set by the `ACCOUNTABLE_DB` environment variable. Tests point it at a temporary file, so they never touch `data/accountable.db`. The end-to-end tests also set `ACCOUNTABLE_E2E=1`, which adds `POST /api/_test/reset`, a route that exists in no other run. The Playwright servers use ports 8001 and 5174.

## Folders

Code is split into a shared layer and one folder per product area. Today there is one area, `crm`. Later areas (such as invoicing) get their own folders beside it. Three rules:

1. Shared code never imports from a product area: `backend/core/` never imports from `crm/`, and `frontend/src/{components,lib,api}` never import from `crm/`.
2. Each resource lives in one place. In the backend, one module holds its routes and its logic, written as plain functions that take a connection (and `today` where needed). In the frontend, one folder holds its pages, form, hooks and pure logic.
3. No abstractions until there is repetition to justify them: no repository classes, no base CRUD class, no service interfaces.

`backend/crm/` never reads the clock. `backend/core/today.py` is the only place the backend works out "today".

```
backend/
  main.py          FastAPI app, includes each module's router, startup seeding
  seed.py          sample data (and --large)
  core/            settings, db (engine, metadata, transaction), errors, today
  crm/             tables, schemas, rules, and one module per resource holding its
                   routes and functions: organizations, contacts, deals, activities,
                   timeline, pipeline, dashboard
  tests/
frontend/src/
  app/             entry, routes, rail, query client
  api/             fetch client, query keys, types generated from the backend's OpenAPI
  components/      shared brand UI: Button, Dialog, DataTable, form fields
  lib/             format.ts (money, dates), dates.ts (today), search.ts, theme.ts (read, save and apply the mode)
  styles/          tokens.css (light and dark values), global styles
  crm/             one folder per section (organizations, contacts, deals,
                   activities, pipeline, dashboard) with its pages, form, hooks and logic
e2e/
shared/            validation-cases.json, checked by both pytest and Vitest
data/              the SQLite file (ignored by git)
```

## Data model

All tables have `id` (integer primary key), `created_at` and `updated_at` (UTC timestamps).

Foreign keys: `ON DELETE SET NULL` for organization and main contact links, `CASCADE` for activities. The delete functions do these changes themselves so the automatic entries get written; the foreign keys are a safety net.

Indexes: every foreign key, `activities(date)`, `activities(follow_up_date, done)`, `deals(stage, position)`, `deals(close_date)`.

## API

JSON under `/api`. Every request from the frontend carries the `X-Client-Date` header (R3.7), added in one place in `frontend/src/api/`. Errors return `422` with `{"errors": {"field": "message"}}` for rule failures, `409` with the existing record's id and name for duplicates, `403` for changes to automatic entries, and `404` for missing records.

| Method and path | Purpose |
|---|---|
| `GET /api/health` | Health check |

The lists return every row with only the columns the table shows. Searching and sorting happen in the browser, which stays well within R8 at 5,000 rows. Timelines page on the server because they can grow long.
