# Plan: building the Accountable MVP

This plan explains how to build what `docs/spec.md` describes, which in turn delivers `docs/intent.md`. The stack is in `docs/TECH_STACK.md`. Requirement numbers (R1 to R8) refer to the spec. The spec once listed twelve "concerns"; they are now ordinary requirements, and this plan names them directly.

The MVP described here is built. The repo now has the backend, frontend and tests listed below, and `docs/STATUS.md` records what was done and how it was checked. The "Files that change" section lists what the MVP added, apart from `docs/STATUS.md`, which was updated at the end of each phase.

## Files that change

### How the code is organized

Both the backend and the frontend are split the same way:
- a small shared layer that knows nothing about sales
- one folder per product area

The MVP has one product area, `crm`. Later areas from the intent (invoicing, inventory and the rest of the ERP) each get a folder beside it, with no changes to the folders already there.

Three rules keep this simple:

1. **Shared code doesn't depend on product areas.**
   - Backend: `core/` never imports from `crm/`.
   - Frontend: `components/`, `lib/` and `api/` never import from `crm/`.
2. **Each resource lives in one place.**
   - Backend: one module holds both its routes and its logic. The logic is plain functions that take a connection (and `today` where needed), so the seed, the tests and later areas can call them without HTTP.
   - Frontend: one folder holds its pages, form, hooks and pure logic.
3. **No abstractions until there's repetition to justify them.**
   - No repository classes, no base CRUD class and no service interfaces.
   - Functions over SQLAlchemy Core are refactored once a second area shows what really repeats.

### Root

| File | Purpose |
|---|---|
| `package.json` | npm workspaces (`frontend`), scripts, root dev dependencies (`concurrently`, `@playwright/test`) |
| `package-lock.json` | Lock file |
| `pyproject.toml`, `uv.lock`, `.python-version` | Python 3.12 project for the backend: FastAPI, uvicorn, SQLAlchemy, Pydantic, and pytest and httpx for tests. Holds the pytest settings (`testpaths = ["backend/tests"]`). |
| `playwright.config.ts` | End-to-end settings: installed Chrome (`channel: "chrome"`), the browser's time zone set to UTC, a 1440×900 window (the spec designs for 1280px and up), one worker, and its own servers and database |
| `shared/validation-cases.json` | Saving-rule examples (record type, input, then the expected error or none), used by both pytest and Vitest so the two sets of checks can't drift apart |
| `docs/STATUS.md` | How to run the app, and what's done, after each phase |
| `docs/spec.md` | The Folders section and the two commands, updated to match this layout |

`README.md` stays as it is. `.gitignore` already ignores `*.db`, `node_modules/`, `.venv/` and the Playwright output, so it doesn't change. The `data/` folder is created by the backend when it's missing, so nothing is committed there.

Root scripts:

| Script | Runs |
|---|---|
| `postinstall` | `uv sync`, so a single `npm install` also sets up Python |
| `dev` | `concurrently -k -n api,web` running `uv run uvicorn backend.main:app --reload --port 8000` and `npm run dev -w frontend`, then printing "Open http://localhost:5173" |
| `seed` | `uv run python -m backend.seed` (passes `--large` through) |
| `types` | `uv run python -m backend.main --openapi frontend/src/api/openapi.json`, then `openapi-typescript frontend/src/api/openapi.json -o frontend/src/api/schema.d.ts` |
| `test` | `npm run test:backend && npm run test:frontend && npm run test:e2e` |
| `test:backend` | `uv run pytest` |
| `test:frontend` | `npm run test -w frontend` (Vitest, single run) |
| `test:e2e` | `playwright test` |

### Backend (`backend/`)

```
backend/
  __init__.py
  main.py
  seed.py
  core/
    __init__.py  settings.py  db.py  errors.py  today.py
  crm/
    __init__.py  tables.py  schemas.py  rules.py
    organizations.py  contacts.py  deals.py  activities.py
    timeline.py  pipeline.py  dashboard.py
  tests/
```

| File | Purpose |
|---|---|
| `main.py` | App factory. Includes each `crm` module's `router` under `/api`, registers the error handlers, has a lifespan hook that creates tables and seeds a new or empty database, and `GET /api/health`. Mounts `POST /api/_test/reset` only when `ACCOUNTABLE_E2E=1`. Run with `--openapi <path>`, it writes the OpenAPI schema to that file and exits (used by `npm run types`). |
| `seed.py` | Sample data from `random.Random(42)`, with dates relative to the UTC date (spec's "Sample data"). It writes through the `crm` functions where that's practical, so it follows the same rules. `--large` adds the R8 sizes with bulk inserts. Runnable with `python -m backend.seed`. |
| `core/settings.py` | Reads `ACCOUNTABLE_DB` (defaults to `data/accountable.db`) and `ACCOUNTABLE_E2E`. Supabase and Render settings go here later. |
| `core/db.py` | The single `MetaData` that every area's tables register on, the engine, `create_all`, and a `transaction()` helper. All SQLite-specific settings (`PRAGMA foreign_keys=ON`, WAL) live here and nowhere else, so moving to Postgres changes one file. |
| `core/errors.py` | `RuleError` (to 422 `{"errors": {...}}`), `DuplicateError` (to 409 `{"id", "name", "message"}`), `NotFound` (to 404), `ReadOnly` (to 403), and their exception handlers |
| `core/today.py` | `get_today` FastAPI dependency: parses `X-Client-Date` (`YYYY-MM-DD`). If the header is missing or invalid it falls back to the UTC date. This is the only place the backend works out "today". |
| `crm/tables.py` | The four tables on `core.db.metadata`, with the columns, check constraint, foreign keys and indexes from the spec |
| `crm/schemas.py` | Pydantic request and response models for the CRM. Their names (`DealOut`, `DealIn` and so on) become the TypeScript type names. |
| `crm/rules.py` | Validation (required fields, email, website and its `https://` prefix, value and probability ranges), `name_key` and `email_key`, stage order and default probabilities, and the lists of open and closed stages |
| `crm/organizations.py` | Router, plus functions: list with counts and open pipeline value, get, create, update, delete preview, and delete (contacts and deals kept, with `deleted_link` entries) |
| `crm/contacts.py` | Router, plus functions: list (status filter) with organization name, get, create, update, delete preview, delete (its activities deleted, deals unlinked, with entries), and `upgrade_to_customer` |
| `crm/deals.py` | Router, plus functions:<br>• list with names and the `late` flag, get, create (top of its column), update, delete preview, delete<br>• `change_stage`, used by the move route and by stage changes from the form<br>• card positions: `position_between`, top of column, and renumbering a column when a gap falls below 1e-9 |
| `crm/activities.py` | Router, plus functions: create, update and delete logged activities, mark done, and write automatic entries (`write_stage_change`, `write_status_change`, `write_deleted_link`) |
| `crm/timeline.py` | Router, plus functions for the contact, deal and organization timelines: one query each, newest first, cursor paging of 50 |
| `crm/pipeline.py` | Router, plus a function for the cards by stage (Won and Lost limited to `closed_days`), each column's total and expected revenue, and board totals |
| `crm/dashboard.py` | Router, plus a function that works out every dashboard figure in one call: headline, open pipeline by stage, 12 months of revenue and deal counts, funnel, follow-ups and recent activity |
| `tests/conftest.py` | Temporary database per test (sets `ACCOUNTABLE_DB` before importing the app and refuses to run against `data/accountable.db`), a `TestClient` that sends a fixed `X-Client-Date`, and small factory helpers |
| `tests/test_*.py` | Listed under Proof |

Route handlers stay short: parse the request, call a function in the same module, return the result. Within `crm/`, modules may call each other. For example, `deals.change_stage` calls `activities.write_stage_change` and `contacts.upgrade_to_customer`.

### Frontend (`frontend/`)

```
frontend/src/
  app/          main.tsx  App.tsx  Rail.tsx  queryClient.ts
  api/          client.ts  keys.ts  openapi.json  schema.d.ts  types.ts
  components/   Button  Dialog  ConfirmDelete  DataTable  SearchBox  Panel
                PageHeader  EmptyState  RowMenu  fields/
  lib/          format.ts  dates.ts  search.ts
  styles/       tokens.css  global.css
  crm/
    organizations/  contacts/  deals/  activities/  pipeline/  dashboard/
```

| File | Purpose |
|---|---|
| `package.json` | React, React Router, TanStack Query, Table and Virtual, dnd-kit (`core`, `sortable`), Recharts, Radix (`dialog`, `dropdown-menu`, `popover`, `tooltip`, `checkbox`, `toggle-group`), React Hook Form, Zod, `@hookform/resolvers`, date-fns, lucide-react, sonner, and the Fontsource packages for Instrument Sans, Instrument Serif and JetBrains Mono. Dev: Vite, TypeScript, Vitest, Testing Library, jsdom, `openapi-typescript`. |
| `index.html`, `vite.config.ts`, `tsconfig.json` | Vite setup:<br>• the entry is `src/app/main.tsx`<br>• `/api` is proxied to `http://localhost:${ACCOUNTABLE_API_PORT ?? 8000}`<br>• holds the Vitest settings (jsdom) |
| `app/main.tsx`, `app/App.tsx` | Fonts, global styles, the Toaster, and the R5 routes inside the layout with the rail |
| `app/Rail.tsx` | The Midnight navigation rail. Adding a product area adds an entry here. |
| `app/queryClient.ts` | The TanStack QueryClient |
| `api/client.ts` | `apiFetch`, which adds `X-Client-Date` (today's local date from `lib/dates.ts`), parses JSON, and throws a typed `ApiError` for 422, 409, 404 and 403 |
| `api/openapi.json`, `api/schema.d.ts` | Generated by `npm run types` and committed. A pytest test fails if `openapi.json` no longer matches the backend, so the types can't drift. |
| `api/types.ts` | Short names for the generated types, such as `export type Deal = components["schemas"]["DealOut"]` |
| `api/keys.ts` | Query keys, and `invalidateAfter(change)`, which lists the queries each kind of change makes stale (for example, a deal move invalidates the pipeline, deals, the deal, its timeline, the dashboard, and the contact if it was upgraded) |
| `components/` | Brand UI with no CRM knowledge:<br>• `Button`, `Dialog`, `ConfirmDelete` (shows the delete-preview counts it's given), `RowMenu`, `EmptyState`<br>• `DataTable` (TanStack Table with Virtual, sortable headings, row menu), `SearchBox`, `Panel`, `PageHeader`<br>• `fields/`: `TextField`, `TextArea`, `SelectField`, `DateField`, `MoneyField`, `PercentField`, `RecordPicker` (a searchable picker that takes its options and an optional "listed first" group) |
| `lib/format.ts` | `money`, `moneyShort`, `percent`, `date` ("Dec 4, 2026"), `month` ("Dec 2026" or "Dec"), `followUpLabel` ("Overdue by 3 days") |
| `lib/dates.ts` | `todayLocal()`, `isBefore`, `daysBetween` |
| `lib/search.ts` | Row search: builds a lowercased text per row once and matches on it |
| `styles/tokens.css`, `styles/global.css` | The spec's token table as CSS variables, plus the tints, type scale and base element styles. Components use CSS Modules (`*.module.css`) that read the tokens. |
| `crm/organizations/` | `OrganizationsList`, `OrganizationPage`, `schema.ts` (Zod), `api.ts` (fetch functions, query and mutation hooks), and `OrganizationForm`. The form's industry field suggests the industries already used (R1.1), taken from the organizations list already loaded, so no new route is needed. |
| `crm/contacts/` | `ContactsList` (status tabs with counts), `ContactPage`, `ContactForm`, `StatusChip`, `schema.ts`, `api.ts` |
| `crm/deals/` | • `DealsList` (Open, Won, Lost or All filter), `DealPage`<br>• `DealForm`: changing the stage sets the probability field to the stage default, and an open stage needs a close date of today or later<br>• `StageChip`, `LateChip`<br>• `stages.ts`: stage order, labels, default probabilities and colors, plus `isLate`<br>• `schema.ts`, `api.ts` |
| `crm/activities/` | • `Timeline` and `TimelineEntry` (logged and automatic styles, Done checkbox, "Load more")<br>• `LogActivityForm`<br>• `ActivityForm`: on a record page the contact or deal is fixed, and from the dashboard it has a picker for either<br>• `schema.ts`, with `isOverdue` and the rule that "done" needs a follow-up date<br>• `api.ts` |
| `crm/pipeline/` | `PipelinePage`, `SummaryStrip`, `Board` (DndContext with pointer and keyboard sensors), `Column`, `Card`, `ReopenDialog`, `api.ts`, and `applyMove.ts`, whose pure functions are:<br>• `applyMove(board, move)`, which returns the new board with columns, totals and positions<br>• `positionBetween`<br>• `boardTotals` |
| `crm/dashboard/` | `DashboardPage`, `QuickSearch` (top row search: matches organization, contact and deal names from the three lists, shows up to 8 results grouped by type, and picking one opens its page), `HeadlinePanel`, `PipelineBlocks`, `RevenueChart` (line), `WonChart` (bar), `Funnel`, `FollowUps` (checkbox rows; "Show all" expands in place), `RecentActivity`, `api.ts` |
| `crm/validation.test.ts`, `**/*.test.ts(x)` | Listed under Proof |
| `app/NotFound.tsx` | The page for unknown routes |

Money and dates are shown by calling `lib/format.ts` directly, with a `.num` class for JetBrains Mono and tabular figures. There are no wrapper components for them.

### End-to-end (`e2e/`)

| File | Purpose |
|---|---|
| `fixtures.ts` | Extends Playwright's `test`: resets the database before each test through `/api/_test/reset`, collects console errors and page errors and fails the test if there are any, and blocks every request that isn't to localhost, failing if one is made (proves it works offline) |
| `helpers.ts` | `dragCard(page, card, target)` (mouse down, small move to start the drag, stepped move, drop), `fillForm`, `openRowMenu`, `expectToast` |
| `*.spec.ts` | Listed under Proof |

`playwright.config.ts` starts two servers for the tests: the backend on port 8001 with `ACCOUNTABLE_DB` set to a file under `test-results/` and `ACCOUNTABLE_E2E=1`, and Vite on port 5174 (`--strictPort`) with `ACCOUNTABLE_API_PORT=8001`. Neither reuses a running server, so the tests never touch the dev database.

## Order of work

Each phase ends with its tests passing and `docs/STATUS.md` updated. The backend comes first because the frontend's optimistic moves and figures have to agree with it.

### Phase 0: Foundation

1. Root `package.json` with the workspace and scripts. `pyproject.toml` with `uv add fastapi uvicorn sqlalchemy pydantic` and `uv add --dev pytest httpx`.
2. `backend/main.py` with `GET /api/health`, plus `core/settings.py` and an empty `core/db.py`.
3. `frontend/` from the Vite React TypeScript template, with the libraries installed, `src/` laid out as above, the `/api` proxy, the fonts, `tokens.css`, the rail layout and an empty page for each route.
4. One test in each runner: pytest calls `/api/health`, Vitest checks `money(12500)`, and Playwright opens `/` and sees the rail. Then `playwright.config.ts` and `e2e/fixtures.ts`.
5. `npm run types` working end to end, producing `openapi.json` and `schema.d.ts`.

**Done when:** on Windows, `npm install` then `npm run dev` serves the app with the rail, and `npm test` runs all three runners and passes.

### Phase 1: Data model, rules and records

1. `crm/tables.py`:
   - the four tables with their columns and indexes
   - the check constraint (exactly one of `contact_id` and `deal_id`)
   - the foreign keys: `ON DELETE SET NULL` for organization and main contact links, `CASCADE` for activities

   The functions still do these changes themselves, so the automatic entries get written. The foreign keys are a safety net.
2. `core/today.py`, `core/errors.py`, `crm/rules.py`, `crm/schemas.py`, and `shared/validation-cases.json`.
3. Create, read, update, delete and list for organizations, contacts, deals and logged activities, with 409 duplicates and 422 errors in the spec's shapes. Deletes are plain at this point.
4. `PATCH /api/activities/{id}/done`, and the 403 for automatic entries. "Done" only applies to an activity with a follow-up date (R1.4):
   - marking done without one returns 422
   - removing the follow-up date sets done back to false
5. Run `npm run types` again, and from now on whenever `schemas.py` changes.

**Done when:** the pytest tests for rules, records and "today" pass.

### Phase 2: Behaviour

1. Card positions in `crm/deals.py`, and `change_stage(conn, deal_id, stage, before_id, after_id, close_date, today)` in one transaction. It:
   - sets the stage and the default probability
   - sets the close date to today on Won or Lost
   - on reopening, requires a close date of today or later
   - places the card
   - writes the "Moved from" entry with `from_value` and `to_value`
   - on Won, upgrades a Lead or Qualified main contact and writes the status entry
2. `POST /api/deals/{id}/move`. `PATCH /api/deals/{id}` sends a stage change through `change_stage` (top of the new column) and keeps a probability that's sent with it.
3. Delete previews and the three cascades from R4, each in one transaction, with their `deleted_link` entries.
4. `crm/timeline.py`:
   - **Contact:** activities on the contact, or on deals whose current `contact_id` is the contact.
   - **Deal:** activities on the deal.
   - **Organization:** activities on contacts of the organization, on deals of the organization, or on deals whose main contact is at the organization.
   - Each is one `select` with an `OR` over these conditions, so an entry can't appear twice. Order is `date desc, created_at desc, id desc`, and the cursor is that triple.
   - Each entry carries the label the screen needs: the deal name, or the contact name on organization timelines.

**Done when:** the pytest tests for stage moves, positions, deletes and timelines pass.

### Phase 3: Pipeline, dashboard and sample data

1. `crm/pipeline.py` and `GET /api/pipeline?closed_days=90` (`closed_days=all` for "Show all"). The Won and Lost totals count every closed deal.
2. `crm/dashboard.py` and `GET /api/dashboard`. Every figure uses `get_today`:
   - **Expected revenue:** the sum of value × probability ÷ 100 over open deals, rounded to whole dollars at the end.
   - **Win rate:** won ÷ (won + lost), counting deals closed in the 90 days up to today. It shows "No closed deals" when the bottom is zero.
   - **Months:** the current month and the 11 before it, by close date, with empty months as 0.
   - **Funnel:** deals created in the last 12 months, using the spec's funnel rule (Dashboard figures). A deal reaches every open stage up to the furthest one it has been in, going by its current stage and every `from_value` and `to_value` in its history. Won deals reach every stage. Lost deals reach only the stages before they were lost.
   - **Follow-ups:** activities that aren't done and have a follow-up date before today or within the next 14 days. Sorted by date, so overdue ones come first, and all of them are returned. The panel shows 10.
   - **Recent activity:** the 10 newest entries by `created_at`.
3. `backend/seed.py` with the spec's counts and rules, stage histories that match each deal's current stage, and `--large`. `npm run seed`, and seeding at startup when the database is new or empty.
4. The test reset route in `main.py`.

**Done when:** the pytest tests for the pipeline, dashboard, sample data and performance pass, and `npm run dev` shows real data at `/api/dashboard`.

### Phase 4: Frontend shared parts

1. `api/client.ts` with the header and `ApiError`, `api/types.ts` over the generated types, and the query keys with `invalidateAfter`.
2. `lib/format.ts`, `lib/dates.ts` and `lib/search.ts`, plus the Zod `schema.ts` in each `crm/` folder, checked together against `shared/validation-cases.json`.
3. The components, checked by eye against mockup B. This includes `DataTable`, with virtualized rows, sorting, search and the row menu.

**Done when:** the Vitest tests for formats, dates, validation and search pass.

### Phase 5: Lists, forms and record pages

1. The organizations, contacts and deals lists, with the Add, Edit and Delete dialogs. Clicking a row opens the record's page. Duplicates show the 409 message with a link to the existing record. `ConfirmDelete` shows the counts from the delete preview.
   - The organization form suggests the industries already used.
   - The deal form's main contact picker lists the organization's contacts first (R1.3).
   - A Won or Lost deal's close date can be edited (R3.3).
2. The record pages: details panel, linked records, timeline with "Log activity", Done checkboxes, edit and delete on logged entries, and the automatic entries' style.
3. A sonner toast after each save ("Deal saved").

**Done when:** the Playwright tests for lists, forms, deletes and activities pass, and every page is checked by eye.

### Phase 6: Pipeline board

1. The board from `GET /api/pipeline`, with columns, cards, the summary strip, "+" on each column to add a deal at that stage, the card filter box, and "Show all" on Won and Lost.
2. dnd-kit with `closestCorners`, a drop placeholder, and pointer and keyboard sensors (pointer starts after 5px so clicking a card still opens it).
3. On drop:
   - **Same stage, or between open stages:** run `applyMove` in the query cache straight away, then `POST /move`. If it fails, restore the snapshot and show a toast with the reason. When it settles, invalidate with `invalidateAfter`.
   - **From Won or Lost to an open column:** leave the cache alone and open `ReopenDialog`. Confirm runs the move above with `close_date`. Cancel changes nothing, so the card stays where it was.
4. A deal form stage change goes through the same invalidation, so the board stays current.

**Done when:** the Vitest tests for `applyMove.ts` and the Playwright tests for the pipeline pass, and dragging feels smooth with the sample data and with `--large`.

### Phase 7: Dashboard

1. The top row: "Dashboard" with today's date, `QuickSearch`, "Log activity" (opens `ActivityForm` with a picker for the contact or deal) and "Add deal" (opens `DealForm`).
2. The headline panel, pipeline blocks, line chart, bar chart, funnel, follow-ups and recent activity, as in mockup B. Totals of $1,000,000 or more use the short form ("$1.2M") with the full figure in a tooltip. Recharts uses flat fills and JetBrains Mono axes, every chart has a tooltip, and the stage name is written on each block and funnel bar (secondary encoding, because Coral and Marigold are close for some color vision).
3. Ticking a follow-up calls the done route, removes the row at once, and invalidates the dashboard and that record's timeline.

**Done when:** the Playwright tests for the dashboard pass, and the screen matches the mockup by eye.

### Phase 8: Size, polish and the walk-through

1. `npm run seed -- --large`, then time the lists, record pages and dashboard in the browser against R8. Fix anything slow and measure again before changing anything.
2. A full walk-through in Chrome as a salesperson would use it (intent success criterion 9): every section and action, each screen by eye, and the console clear. The Traceability table under Proof is the checklist, including its "by eye" rows. Then reset with `npm run seed`.
3. Check the layout rules from "How the code is organized": a grep finds no import from `crm` in `core/`, `components/`, `lib/` or `api/`.
4. Update `docs/STATUS.md` with how to run, test, reset and regenerate types, and what's done.

**Done when:** `npm test` passes from a fresh clone after `npm install`, and the walk-through finds nothing open.

## Risks

Ordered from most to least risky.

1. **The pipeline drag is the riskiest step.** It combines cross-column and in-column moves, an optimistic update to totals that include hidden Won and Lost deals, a rollback, and a reopen dialog that has to cancel cleanly. *Mitigation:*
   - `applyMove` is a pure function with its own tests, and it adds and subtracts the moved deal's value from the server's totals rather than adding up the visible cards.
   - The server's move route is tested before any UI exists.
   - Reopen moves are never applied optimistically.
   - Playwright drags with real mouse steps, and one test uses the keyboard.
2. **Playwright drags with dnd-kit can be flaky.** dnd-kit needs pointer events with movement before it starts a drag. *Mitigation:* the `dragCard` helper moves past the 5px start distance, then moves in steps and waits for the placeholder before dropping. Tests check the result after a reload instead of just after the drop.
3. **Frontend and backend drifting apart.** This covers both the saving rules and the API shapes. *Mitigation:*
   - `shared/validation-cases.json` is run by both pytest and Vitest.
   - TypeScript types are generated from the backend, and a pytest test fails when the committed `openapi.json` is out of date.
   - The backend's answer is final (R2.5), and forms show server errors under the field.
4. **"Today" disagreeing between browser, backend and tests.** *Mitigation:*
   - `core/today.py` is the only source of today in the backend, and a grep for `date.today` and `datetime.now` in `crm/` should find nothing.
   - Playwright runs the browser in UTC, so its date matches the seed's.
   - Vitest uses `vi.setSystemTime`, and pytest sends a fixed header.
5. **Timeline queries at 20,000 activities.** The organization timeline's `OR` across contacts and deals could scan the table. *Mitigation:* indexes on `activities(contact_id)`, `activities(deal_id)` and `activities(date)`, cursor paging, and a timed pytest test at `--large`. If it's slow, split the query into a `UNION` of indexed parts and check again with timings.
6. **Funnel and win-rate figures that look plausible but are wrong.** *Mitigation:* `test_dashboard.py` builds a small dataset by hand with the expected answers written in the test.
7. **Fractional positions losing precision** after many drops in the same spot. *Mitigation:* renumber the column below a 1e-9 gap, with a test that drops 60 times between the same two cards.
8. **Tests wiping real data.** *Mitigation:* `conftest.py` and the Playwright config both set `ACCOUNTABLE_DB`. `conftest.py` refuses to run if it points at `data/accountable.db`. The reset route only exists with `ACCOUNTABLE_E2E=1`, and a pytest test checks it returns 404 otherwise.
9. **`npm run dev` on Windows.** Path separators, `uv` not being on PATH, and child processes left running when stopped. *Mitigation:* npm scripts only, `concurrently -k`, and `postinstall` runs `uv sync`, so a missing `uv` shows up at install with a clear error. The scripts avoid shell-specific syntax (no `&&` inside a single command's arguments, no environment variables set inline, no `rm` or `cp`). Phase 0 is checked on Windows (this machine). Mac and Linux aren't checked for now, and STATUS.md says so.
10. **Lists with 5,000 rows.** *Mitigation:* virtualized rows, search text built once per row with `useMemo`, and a sort on the already-loaded data. The search and sort time is measured in the Phase 8 check.
11. **Stale screens after a change.** For example, the dashboard not showing a deal that was just won. *Mitigation:* every mutation goes through `invalidateAfter`, which is tested in Vitest, and the end-to-end tests check the dashboard after a win and a new follow-up.
12. **Modules in `crm/` growing large.** `deals.py` holds routes, stage changes and positions. *Mitigation:* when a module passes about 400 lines, split it into a package with the same name (for example `crm/deals/`, holding `routes.py`, `stage.py` and `positions.py`). Callers import from the same place, so nothing else changes.
13. **No migrations.** `create_all` doesn't change existing tables, so a schema change later in the build needs `npm run seed` to reset. This is fine for the MVP, and STATUS.md says so. Alembic comes with the move to Supabase.
14. **Working offline.** Fonts or chart assets fetched from a CDN would break offline use. *Mitigation:* Fontsource packages only. The end-to-end fixture fails any test whose page requests something outside localhost.

**What this could break:** the repo had no app code when the MVP started, so no existing code was affected. The changes outside new folders are:
- the root `package.json` and `pyproject.toml`
- `docs/STATUS.md`
- the Folders section and two commands in `docs/spec.md`

`README.md` and `.gitignore` are left alone.

**Decided against:**
- **The `backend/app/` level, and separate `routers/` and `services/` folders.** They double the file count, and sorting by kind of file scatters each feature across folders. One module per resource keeps a feature in one place, and the `core`/`crm` split shows where later areas go.
- **Repository classes, a base CRUD class, or service interfaces.** Nothing repeats enough yet to justify them.
- **An ORM,** because the stack says SQLAlchemy Core.
- **Server-side search and sort.** Client-side is fast enough at 5,000 rows and keeps the API simple. Timelines are the exception and page on the server.
- **Hand-written TypeScript types.** They would drift as the API grows. Generated types cost one script.
- **A separate table for automatic entries,** because one table keeps timelines to one query.
- **Whole-number positions with a renumber on every drop,** which means a write per card.
- **A follow-ups page,** since "Show all" expands the panel in place.
- **A global state library,** because TanStack Query covers server data and the rest is local state.
- **Tailwind,** because CSS Modules with the token variables keep the brand in one file.
- **Wrapper components for money and dates,** because calling the format functions is enough.

## Proof

All of these run from `npm test`. Requirement numbers show what each test proves.

### Unit tests: pytest (`backend/tests/`)

**`test_health.py`**
- `/api/health` returns 200.

**`test_openapi.py`**
- The committed `frontend/src/api/openapi.json` matches `app.openapi()`. If it fails, run `npm run types`.

**`test_today.py`** (R3.7)
- A valid header sets today.
- A missing or malformed header falls back to the UTC date.
- A deal closing on the header date isn't late, and one closing the day before is.

**`test_rules.py`** (R2)
- Every case in `shared/validation-cases.json`.
- Name and email keys ignore capitals and spaces at either end.
- A website gets `https://`.
- Value and probability ranges.

**`test_organizations.py`** (R1.1, R2.3)
- Create, get, update and list with counts and open pipeline value.
- A duplicate name with different capitals or spaces returns 409 naming "Acme Corp".
- A missing name returns 422 "Add a name".

**`test_contacts.py`** (R1.2)
- An email or a phone is required.
- A duplicate email returns 409.
- An empty email is allowed several times.
- The status filter works.

**`test_deals.py`** (R1.3)
- Saving the form requires an organization.
- An open deal requires a close date.
- The `late` flag is set.
- A new deal goes to the top of its column.

**`test_activities.py`** (R1.4, R1.5)
- Exactly one of contact or deal (422, and the database check constraint).
- Edit, delete and done work on logged activities.
- Edit, delete and done return 403 on automatic entries.
- A future date is allowed.
- Marking done without a follow-up date returns 422.
- Removing the follow-up date sets done back to false.

**`test_stage_moves.py`** (R3, R3.8, R3.9)
- The stage default probability is set on a move.
- A hand-set probability is kept until the stage changes.
- Won or Lost sets the close date to today.
- The close date of a Won or Lost deal can be edited afterwards, including to a past date.
- Reopening clears the close date and needs a new one of today or later, with 422 if it's missing or in the past.
- A "Moved from Proposal to Negotiation" entry is written with `from_value` and `to_value`.
- Winning upgrades a Lead main contact to Customer and writes the status entry.
- A Customer isn't changed.
- Reopening doesn't lower the status.
- A deal with no organization can still be moved.
- A form stage change behaves like a move and lands at the top.

**`test_positions.py`**
- Midpoints between cards.
- Top and bottom of a column.
- Renumbering after 60 drops in one gap, with the order kept.

**`test_deletes.py`** (R4)
- **Previews:** the counts in each preview.
- **Organization:** the contacts and deals are kept with no organization, and each gets "Organization Acme Corp (deleted)".
- **Contact:** the contact's activities are deleted, its deals are kept with no main contact, and they get "Main contact Jane Smith, CFO (deleted)" ("Main contact Jane Smith (deleted)" with no job title).
- **Deal:** the deal's activities are deleted.
- **Transactions:** a failure part-way leaves everything unchanged.

**`test_timeline.py`** (timeline rules, R3.10)
- A contact's timeline includes its main deals' activities, labelled with the deal name.
- Changing the main contact moves those entries, and status entries stay where they were.
- An organization's timeline shows each entry once with the right label.
- Order is date, then created time, newest first.
- Cursor paging returns every entry once.

**`test_pipeline.py`** (Pipeline screen: Won and Lost columns)
- Won and Lost return the last 90 days by default, and all with `closed_days=all`.
- The column totals count every closed deal.
- The board totals leave out Won and Lost.
- Expected revenue per column.

**`test_dashboard.py`** (intent's dashboard, spec's Dashboard figures: funnel and months)
- From a hand-built dataset:
  - expected revenue and open totals
  - won this month and win rate (and the case with nothing closed)
  - the late count
  - revenue and deal counts for 12 months, including empty months and a deal closed 13 months ago being left out
  - the funnel values and shares, including a deal lost from Proposal
  - follow-ups (overdue first, 14-day window, done ones left out)
  - recent activity order

**`test_seed.py`** (sample data, R7)
- The counts are in range.
- Every record passes the R2 rules.
- Every open stage has deals, 3 or 4 are late, and there are about 8 won and 5 lost.
- Each stage history ends at the deal's current stage.
- Follow-ups due soon and overdue exist.
- The same output every run for a fixed date.
- Startup seeds a new database and leaves one with data alone.
- `seed` resets.

**`test_persistence.py`** (intent constraint: every change is kept)
- A record created through the API is still there after the app is built again on the same database file (a restart).
- The restart doesn't reseed a database that has data.

**`test_testing_route.py`**
- `/api/_test/reset` returns 404 unless `ACCOUNTABLE_E2E=1`.

**`test_performance.py`** (R8)
- Builds the `--large` data once per session, then times each request with the test client:
  - each list, under 1 s
  - a contact's and an organization's timeline first page, under 500 ms
  - the dashboard, under 1 s
  - a move, under 200 ms

### Unit tests: Vitest (`frontend/src/`)

**`lib/format.test.ts`** (R6)
- "$12,500", "$0", "$1.2M".
- "50%".
- "Dec 4, 2026", "Dec 2026" and "Dec".
- "Overdue by 1 day" and "Overdue by 3 days", "Due today", "Due in 5 days".
- `moneyShort` leaves amounts under $1,000,000 in full.

**`lib/dates.test.ts`** (R3.7)
- `todayLocal` uses the local date and not the UTC date, using `vi.setSystemTime`.
- `daysBetween` across months.

**`crm/deals/stages.test.ts`** (R3.2, R3.6)
- Default probabilities.
- `isLate` across today's boundary.

**`crm/activities/schema.test.ts`**
- `isOverdue` across today's boundary.
- Done is refused without a follow-up date.

**`crm/validation.test.ts`** (R2)
- Every case in `shared/validation-cases.json`, run against the `schema.ts` for its record type.
- The deal form needs a close date only while open.
- Reopening needs a date of today or later.

**`crm/pipeline/applyMove.test.ts`** (R8.4, Pipeline screen)
- `applyMove` within a column (order and positions).
- `applyMove` across open columns (counts, totals and expected revenue, with the board totals unchanged).
- Moving to Won (the board totals drop and the Won total rises, hidden deals included).
- Moving from Won to open.
- `positionBetween` at the top, middle and bottom.

**`lib/search.test.ts`**
- Matches any text column, ignoring case.
- 5,000 rows filter in under 100 ms.

**`api/client.test.ts`**
- `X-Client-Date` is sent on every request.
- 422, 409 and 404 become `ApiError` with the fields and the existing record.

**`api/keys.test.ts`**
- Each change invalidates the queries the plan lists (a deal move hits the pipeline, deals, the dashboard and the contact, for example).

**`components/ConfirmDelete.test.tsx`**
- Shows the preview counts in the spec's wording.

**`crm/deals/DealForm.test.tsx`**
- Changing the stage updates the probability field.
- Saving with no organization shows "Pick an organization".
- The main contact picker lists the chosen organization's contacts first (R1.3).

**`crm/organizations/OrganizationForm.test.tsx`** (R1.1)
- The industry field suggests the industries already used, each once.

**`crm/dashboard/QuickSearch.test.tsx`**
- Matches organization, contact and deal names, ignoring case.
- Groups results by type and shows at most 8.

### End-to-end: Playwright (`e2e/`, installed Chrome)

Every test resets the data first, fails on any console error, and fails if the page requests anything outside localhost.

**`dashboard.spec.ts`**
- Loads at `/` with the sample data.
- The headline, the three charts and the pipeline blocks show figures that match `/api/dashboard`.
- Hovering a chart point shows a tooltip with the exact figure.
- Ticking a follow-up removes it.
- With more than 10 follow-ups due (extra ones added through the API), "Show all" lists them all.
- After adding a $2,000,000 deal through the API, the open value shows in the short form (such as "$2.2M") and its tooltip shows the full figure.
- Quick search finds a contact by part of its name, and picking it opens the contact's page.
- "Log activity" logs a call on a deal picked in the form, and it appears in recent activity.
- "Add deal" adds a deal, and the open totals change.

**`organizations.spec.ts`**
- Add, search, sort both ways, edit, then check after a reload.
- Clicking a row opens the organization's page.
- The industry field suggests an industry already used.
- A duplicate name shows "Acme Corp already exists." with a link to it.
- A missing name shows "Add a name".
- The organization page shows its contacts, deals and combined timeline, with labels.

**`contacts.spec.ts`**
- Add, search, sort, edit, then check after a reload.
- Clicking a row opens the contact's page, which shows its organization and deals.
- The status tabs filter, with counts.
- A contact with no email or phone shows "Add an email or a phone number".
- A duplicate email is refused.

**`deals.spec.ts`**
- Add, search, sort, edit, then check after a reload.
- Clicking a row opens the deal's page, which shows its organization and main contact.
- The main contact picker lists the organization's contacts first.
- The Open, Won, Lost and All filter.
- A late deal shows the Late chip.
- Changing the stage in the form changes the probability and writes the timeline entry.
- Editing a Won deal's close date keeps the new date after a reload.

**`deletes.spec.ts`**
- Deleting an organization shows the counts. Its deals then show "No organization" in the list and the note in their timeline, and editing one asks for an organization.
- Deleting a contact shows the counts, and its deals show the main-contact note.
- Deleting a deal removes it and its activities.

**`activities.spec.ts`**
- Log a call with a follow-up on a deal. It appears at the top of the deal's timeline and on its main contact's timeline, labelled with the deal. The follow-up appears on the dashboard.
- Log a note on a contact. The date field starts at today, and the note appears at the top of the contact's timeline.
- Tick a follow-up's Done checkbox on a timeline. It stays ticked after a reload and leaves the dashboard.
- Edit and delete a logged entry.
- Automatic entries have no menu.
- With more than 50 entries on a deal (added through the API), "Load more" shows the rest with none repeated.

**`pipeline.spec.ts`**
- Drag a card to another open column. The stage chip, the column totals and the board totals change at once.
- After a reload, the deals list shows the new stage and probability.
- Drag within a column to the middle. The order holds after a reload.
- Drag a Won card to an open column and cancel: the card is back in Won and nothing changed after a reload.
- Do the same and confirm with a date: the deal is open with that date.
- The move appears in the dashboard's recent activity.
- Win a deal whose main contact is a Lead: the contact shows Customer and has the status entry, and the dashboard's "won this month" rises by the deal's value.
- When the server refuses a move (the request made to fail in the test), the card goes back to where it was and a message explains why.
- A late deal's card shows the Late chip.
- Typing in the filter box leaves only the matching cards.
- "+" on a column adds a deal at that stage.
- "Show all" on Won shows older deals.
- One move done with the keyboard.

**`pages.spec.ts`**
- Visits every route and a record page of each kind, with no console errors and no requests outside localhost.
- Checks the rail marks the current section.

**`seed.spec.ts`** (runs last)
- `npm run seed` brings back the sample data after a change, using its own database file.

### Manual check before calling it done

From intent success criterion 9, in Phase 8:
- A full walk-through in Chrome, with the console open, at the sample size.
- Timings at the `--large` size against R8.

Anything found becomes a test before it's fixed.

### Traceability

Every requirement in the spec and every success criterion in the intent, with the phase that delivers it and the tests that prove it.
- **Phases:** 0 Foundation · 1 Records and rules · 2 Behaviour · 3 Pipeline, dashboard and sample data · 4 Frontend shared parts · 5 Lists, forms and record pages · 6 Pipeline board · 7 Dashboard · 8 Size and walk-through.
- **How tests are named:** files ending in `.spec` are Playwright, files starting with `test_` are pytest, and files ending in `.test` are Vitest.
- **Maintenance:** when the spec changes, this table changes with it.

#### Records and saving rules

| Requirement | Phase | Proof |
|---|---|---|
| R1.1 Organization fields | 1, 5 | test_organizations, organizations.spec |
| R1.1 Industry suggestions from values already used | 5 | OrganizationForm.test, organizations.spec |
| R1.2 Contact fields and status | 1, 5 | test_contacts, contacts.spec |
| R1.3 Deal fields | 1, 5 | test_deals, deals.spec |
| R1.4 Activity fields, exactly one of contact or deal | 1, 5 | test_activities, activities.spec |
| R1.4 Done only applies with a follow-up date | 1, 4 | test_activities, activities/schema.test |
| R1.5 Automatic entries look different and are read-only | 1, 5 | test_activities, activities.spec |
| R2.1 Required fields, error under the field | 1, 4, 5 | test_rules, validation.test, organizations.spec, contacts.spec |
| R2.2 Email and website format, `https://` added | 1, 4 | test_rules, validation.test |
| R2.3 Duplicates refused, message links to the existing record | 1, 5 | test_organizations, test_contacts, organizations.spec, contacts.spec |
| R2.4 Value and probability ranges | 1, 4 | test_rules, validation.test |
| R2.5 Frontend checks first, backend has the final say | 1, 4, 5 | shared validation cases, client.test |
| R1.2: email or phone, with its message | 1, 4 | test_contacts, contacts.spec |

#### Stages and status

| Requirement | Phase | Proof |
|---|---|---|
| R3.1 "Moved from" entry on the deal | 2 | test_stage_moves, deals.spec |
| R3.1 The same entry in recent activity | 3, 7 | test_dashboard, pipeline.spec |
| R3.2 Default probability, a hand-set one kept | 2, 5 | test_stage_moves, DealForm.test, pipeline.spec |
| R3.3 Close date set to today on Won or Lost | 2 | test_stage_moves |
| R3.3 Close date can be edited after closing | 2, 5 | test_stage_moves, deals.spec |
| R3.4 Reopen dialog, and cancel leaves the card | 2, 6 | test_stage_moves, pipeline.spec |
| R3.5 Main contact becomes a customer, never lowered | 2, 6 | test_stage_moves, pipeline.spec |
| R3.6 Late deals stand out in the table and on cards | 1, 5, 6 | test_deals, stages.test, deals.spec, pipeline.spec |
| R3.7: "today" from the browser, UTC fallback | 1, 4 | test_today, dates.test, client.test |
| R3.9: a deal with no organization can be dragged | 2 | test_stage_moves |
| R3.8: changing the stage in the form works like a drag | 2, 5 | test_stage_moves, deals.spec |

#### Deletes

| Requirement | Phase | Proof |
|---|---|---|
| R4.1 Organization: links kept, note on each | 2, 5 | test_deletes, deletes.spec |
| R4.2: contact's activities deleted, deals unlinked with a note | 2, 5 | test_deletes, deletes.spec |
| R4.3 Deal and its activities | 2, 5 | test_deletes, deletes.spec |
| R4.4 Activity: plain confirm, no delete on automatic entries | 1, 5 | test_activities, activities.spec |
| Confirm dialog shows counts | 2, 4, 5 | test_deletes, ConfirmDelete.test, deletes.spec |
| One transaction per delete | 2 | test_deletes |
| A deal with no organization asks for one on its next edit | 1, 5 | test_deals, deletes.spec |

#### Screens, lists and record pages

| Requirement | Phase | Proof |
|---|---|---|
| R5 Routes for the five sections | 0, 5–7 | pages.spec |
| Lists: search, sort, add, edit, delete | 4, 5 | search.test, organizations.spec, contacts.spec, deals.spec |
| Clicking a row opens the record | 5 | organizations.spec, contacts.spec, deals.spec |
| Contact status tabs with counts | 1, 5 | test_contacts, contacts.spec |
| Deals filter: Open, Won, Lost or All | 5 | deals.spec |
| Organization page: contacts, deals, combined timeline | 2, 5 | test_timeline, organizations.spec |
| Contact page and deal page show their linked records | 5 | contacts.spec, deals.spec |
| R1.3: picker lists the organization's contacts first | 4, 5 | DealForm.test, deals.spec |
| R6.1–R6.4 Formats | 4 | format.test |
| R6.2 Short totals with the full figure in a tooltip | 4, 7 | format.test, dashboard.spec |

#### Timelines and activities

| Requirement | Phase | Proof |
|---|---|---|
| Contact timeline includes its main-contact deals' activities, labelled | 2, 5 | test_timeline, activities.spec |
| R3.10: changing the main contact moves those entries | 2 | test_timeline |
| Organization timeline: each entry once, labelled | 2, 5 | test_timeline, organizations.spec |
| R1.4: future dates allowed, same-date order by save time | 1, 2 | test_activities, test_timeline |
| Paging, with "Load more" | 2, 5 | test_timeline, activities.spec |
| Log an activity on a deal or a contact, date defaults to today | 5 | activities.spec |
| Follow-up Done checkbox on a timeline | 5 | activities.spec |
| Edit and delete a logged activity | 1, 5 | test_activities, activities.spec |

#### Pipeline

| Requirement | Phase | Proof |
|---|---|---|
| Six columns | 6 | pipeline.spec |
| Drag across and within columns, and it holds after a refresh | 2, 6 | test_positions, test_stage_moves, pipeline.spec |
| Board and column totals change at once | 3, 6 | test_pipeline, applyMove.test, pipeline.spec |
| Add a deal straight into a column | 6 | pipeline.spec |
| Pipeline screen: Won and Lost show 90 days, "Show all", totals count every deal | 3, 6 | test_pipeline, pipeline.spec |
| Keyboard dragging | 6 | pipeline.spec |
| Card filter box | 6 | pipeline.spec |
| Card goes back with a message if the server refuses | 6 | pipeline.spec |
| Card content and look | 6, 8 | By eye in the walk-through |

#### Dashboard

| Requirement | Phase | Proof |
|---|---|---|
| Top row: quick search, "Log activity", "Add deal" | 7 | QuickSearch.test, dashboard.spec |
| Expected revenue, open value and count | 3, 7 | test_dashboard, dashboard.spec |
| Won this month, win rate, late count | 3, 7 | test_dashboard, dashboard.spec |
| Open pipeline by stage | 3, 7 | test_dashboard, dashboard.spec |
| Dashboard figures (months): revenue by month (line) and deals won by month (bar) | 3, 7 | test_dashboard, dashboard.spec |
| Dashboard figures (funnel): sales funnel | 3, 7 | test_dashboard, dashboard.spec |
| Follow-ups, overdue or due in 14 days, tick to mark done, "Show all" | 3, 7 | test_dashboard, dashboard.spec |
| Recent activity, latest 10 | 3, 7 | test_dashboard, pipeline.spec |
| Chart tooltips with exact figures | 7 | dashboard.spec |
| Success criterion 6: dashboard updates after a win and after a new follow-up | 6, 7 | pipeline.spec, activities.spec |
| Success criterion 7: visually stunning, follows mockup B | 7, 8 | By eye in the walk-through |

#### Running, data and performance

| Requirement | Phase | Proof |
|---|---|---|
| R7.1 One command, prints the address (Windows) | 0 | Phase 0 check |
| R7.1 Mac and Linux | — | Skipped for now: scripts avoid shell-specific syntax, and STATUS.md notes they haven't been tried there |
| R7.1 / R7.4 Works offline, Fontsource fonts | 0 | e2e fixture blocks anything outside localhost |
| R7.2 New database seeded on start | 3 | test_seed |
| R7.3 `npm run seed` resets the data | 3 | test_seed, seed.spec |
| Changes kept after a refresh | 5, 6 | every spec checks after a reload |
| Changes kept after a restart | 1 | test_persistence |
| Sample data counts and rules | 3 | test_seed |
| R8.1–R8.3 Response times at the large size | 3, 8 | test_performance, search.test, Phase 8 timing |
| R8.4 Smooth dragging at the large size | 6, 8 | applyMove.test, Phase 8 by hand |
| Tests use their own database | 0 | conftest guard, test_testing_route |
| Look and feel: stage colors, brand tokens, light mode, 1280px and up | 0, 4–8 | 1440×900 Playwright window, by eye |
| Success criterion 1: non-technical start, lands on the dashboard | 0, 3, 7 | dashboard.spec, Phase 8 |
| Success criterion 9: walk-through in a real browser | 8 | Manual |
