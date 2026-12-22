# Status

The MVP is built to `docs/changes/mvp/plan.md`, phases 0 to 8. All three test runners pass.

## Dark mode

Built to `docs/changes/dark-mode/plan.md`. The toggle is at the bottom of the rail. The choice is in `localStorage` (`accountable-theme`) and an inline script in `index.html` applies it before the first paint.

- **Tokens**: every color is a token in `tokens.css`. Dark values sit on `:root[data-theme="dark"]`. No hex or rgba is left outside that file (checked by grep). Charts and stage colors read the tokens through `var()`, and Recharts accepts that, so no helper was needed.
- **Dark values**: `--info-text` `#4CB8DC`, `--alert-text` `#FF7D9A`, `--primary-text` and `--secondary-text` stay Sea Green and Marigold (already above 4.5:1 on both surfaces).
- **Added `--raised`**: the dialog panel color matched the list behind it (plan risk 7), so dialogs, menus, pickers, the quick-search results and the dragged card use a faint Sea Mist tint of the panel in dark mode. It is the same as `--panel` in light mode.
- **Checked**: light screenshots of the dashboard and pipeline were byte-identical to the baseline after the token move (phase 1). The four screenshots were retaken after the two brand colors were darkened. The four screenshots are in `docs/changes/dark-mode/`. Walked in dark mode: dashboard with chart tooltip, organizations list, row menu, add dialog with errors, deal page, contact page, pipeline with a card mid-drag, and a toast. The delete and reopen dialogs are covered by `e2e/theme.spec.ts`.
- **Brand colors darkened**: Cerulean is now `#107FA4` and Raspberry `#D23E62` so white text on them passes 4.5:1 (it was 3.96 and 3.62). This changes light mode slightly, as agreed. `contrast.test.ts` checks every text pairing at 4.5:1 and the focus ring and chart colors at 3:1, in both modes.
- **Tests**: `theme.test.ts`, `ThemeToggle.test.tsx`, `contrast.test.ts` (Vitest) and `e2e/theme.spec.ts` (8 tests).
- **Seed fix**: seeded timestamps are now capped at the current time. Before, today's seeded activities were stamped later in the day than the real clock and outranked new activity in recent activity, which failed two e2e tests before late afternoon.
- **Dropdowns**: `SelectField` is now a Radix Select that shares the picker's styles, in place of the browser's own list. `@radix-ui/react-select` is pinned to 2.4.1: newer releases bring a second copy of Radix's focus handling, and the dialog then takes focus back from the open list, so nothing highlights and the keyboard does nothing. Upgrade the Radix packages together.
- **Industry and calendars**: `SuggestField` replaces the browser's `datalist`, and `DateField` keeps the native date box for typing but opens a `react-day-picker` calendar in place of the browser's. Both follow the mode through the tokens. Firefox does not let the page hide its own calendar icon; only Chrome is checked.
- **Harness**: `docs/REVIEW.md` got two passes (docs match the final state, checks are not loosened), `docs/IMPROVE.md` was tightened, and the brand skill's dark panel color now matches the spec.

## Spec split by area

`docs/spec.md` is now a short summary with an index, and the detail is in one file per area in `docs/specs/`. Only where the text lives changed, not what it says. `AGENTS.md`, `docs/REVIEW.md` and the reviewer and ui-check agents point to the area files.

## CI

CI (`.github/workflows/ci.yml`) runs `npm run check:quick` on every push, without the end-to-end tests. They run only in `npm run check` and `npm test` on your own computer, so run `npm run check` before each merge.

## Run it

You need Node.js 24 or later and `uv`. On Windows this is checked. Mac and Linux are not checked yet; the scripts avoid shell-specific syntax, so they should work.

```
npm install        # also runs `uv sync` for the Python side
npm run dev        # starts the API (port 8000) and the web app, then prints "Open http://localhost:5173"
```

The data is a SQLite file at `data/accountable.db`. A new or empty database is filled with the sample data when the API starts. It works offline (fonts are npm packages).

| Command | What it does |
|---|---|
| `npm run dev` | API and web app together |
| `npm run seed` | Resets the database to the sample data. `npm run seed -- --large` adds about 1,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities for size checks |
| `npm run check` | Prettier, ESLint, ruff, complexity limit 15, tsc, ty, gitleaks, then `npm test` with 80% unit coverage (backend and frontend). `npm run check:quick` skips Playwright. `npm run format` fixes formatting |
| `npm test` | pytest, then Vitest, then Playwright (installed Chrome). Needs nothing else running. They use their own ports (8001, 5174) and database files |
| `npm run types` | Regenerates `frontend/src/api/openapi.json` and `schema.d.ts` from the backend. Run it whenever `backend/crm/schemas.py` changes. A pytest test fails if they are out of date |

There are no migrations. If a table changes, run `npm run seed` to rebuild the database. Alembic comes with the move to Supabase.

## Done

- **Backend** (`backend/`): `core/` (settings, db, errors, today) and `crm/` (organizations, contacts, deals, activities, timeline, pipeline, dashboard). SQLAlchemy Core, no raw SQL. Every delete and stage change is one transaction.
- **Frontend** (`frontend/src/`): shared `components/`, `lib/`, `api/`, and one folder per section under `crm/`. Types come from the backend's OpenAPI.
- **Screens**: dashboard, organizations, contacts, deals (lists, forms, record pages with timelines), and the pipeline board with drag and drop, optimistic totals, rollback and the reopen dialog.
- **Sample data**: 10 organizations, 25 contacts, 30 deals, 153 activities (74 logged), dated from the day it runs.
- **Tests**: 171 pytest, 556 Vitest, 72 Playwright. The saving rules are one JSON file (`shared/validation-cases.json`) run by both pytest and Vitest.
- **Layout rules checked by grep**: nothing in `backend/core/` or in `frontend/src/{components,lib,api}` imports from `crm`, and `backend/crm/` never reads the clock.

## Checked at the large size

Real Chrome against `npm run dev`, with the `--large` data (1,010 organizations, 5,025 contacts, 2,030 deals, 25,870 activities). Times vary a lot on this machine, so these are ranges over several runs.

| Requirement | Measured |
|---|---|
| R8.1 Lists under 1 s | 0.13 to 0.25 s moving between screens. 0.65 to 1.2 s for a full page load, which includes the dev server sending every module |
| R8.1 Search and sort under 100 ms | Median about 50 ms, slowest about 100 ms (5,025 contacts) |
| R8.2 Record pages and timelines under 500 ms | 0.16 to 0.19 s from a list. API timelines under 35 ms |
| R8.3 Dashboard under 1 s | 0.5 s moving between screens. 0.96 to 1.2 s for a full page load. API 0.1 to 0.27 s |
| R8.4 Smooth dragging | Frames stay at 17 ms while moving. There is one pause of about 0.2 to 0.3 s when a card is picked up, and about 0.1 s on drop |

What was slow and what fixed it: the dashboard loaded all three big lists for its search box (now loaded on first use), the table drew a Radix menu on every row (now only on the open row), TanStack's default text sort (now a plain collator), and every card redrew on each drag move (now memoized). Each change was measured before and after.

## Choices and limits to know about

- The board draws 25 cards per column, then offers "Show N more". Without that, a column of 130 cards makes pick-up pause for half a second.
- "Show all" on Won or Lost switches both columns, because the board has one `closed_days` setting.
- Reopening from Won or Lost is never applied before the server answers (plan risk 1). Other moves are, and expected revenue can be off by $1 until the answer arrives.
- Muted text is Midnight at 72%, not 65%, to keep the 4.5:1 contrast the spec asks for.
- Chrome logs every 409 and 422 as a console error. The Playwright fixture lets those two through (the form handles them); any other console error or request outside localhost fails the test.
- The organizations list shows all deals, not open deals, because the API returns `deal_count`.
- Duplicate contact emails say "Jane Smith already uses this email." with a link to Jane Smith.
- The funnel counts a deal that was reopened from Won as having reached Won, because the rule reads every stage in its history.
- Instrument Serif is installed but no screen uses it.

## Walk-through

Every screen and action was used in Chrome at the sample size: dashboard (search, tooltips, follow-ups, log activity, add deal), the three lists (add, search, sort, edit, delete, duplicates, status tabs), record pages (timeline, log, done, edit, delete), and the pipeline (drag across and within columns, keyboard, reopen with cancel and confirm, refused move, filter, "+", show all). The console was clear. It found two things, both fixed and now covered by tests: editing a logged activity on a deal could not save, and a late deal lost its Late chip when dragged between open columns.

## Review findings (branch review against `docs/REVIEW.md`)

No Important findings. Seven smaller ones, all fixed:

| # | Finding | Fix |
|---|---|---|
| 1 | A deal created directly as Won (for example with "+" on the Won column) did not make its Lead or Qualified main contact a Customer (R3.5) | `deals.create` now calls `upgrade_to_customer` for Won. Test in `backend/tests/test_review_fixes.py` |
| 2 | Two saves racing on the same organization name or contact email hit the unique index and returned a 500 | Create and update catch `IntegrityError`, re-run the duplicate check and return the 409 with the existing record |
| 3 | The dashboard returned every overdue follow-up, however many | Capped at 100 (`FOLLOW_UP_LIMIT`). The panel still shows 10 and "Show all" |
| 4 | Spec said the organizations list shows "open deals"; the code shows all deals | Spec changed to match the code |
| 5 | Spec said muted text is Midnight at 65%; the code uses 72% for contrast | Spec changed to match the code |
| 6 | Spec described "Show all" per column; it switches Won and Lost together | Spec changed to say so |
| 7 | Deal timelines passed the string `"none"` to a parameter documented as `'deal'`, `'contact'` or `None` | `label_for` is now `'deal'`, `'contact'`, `'all'` or `'none'`, documented on `present_entry` |

## Second branch review (against `docs/REVIEW.md`)

No Important findings. Found and fixed in the same change (3 was confirmed by the author, no code change):

| # | Finding | Fix |
|---|---|---|
| 1 | Out-of-range numbers returned 500: a huge id in the URL (spec says 404), a huge `organization_id` or `contact_id` in a body, `closed_days=99999999999`, and an `X-Client-Date` of `0001-01-01` or `9999-12-31` | A huge id in a URL is a 404 (handler for SQLite's overflow error). Ids in request bodies are limited to 1 to 2^63-1 (`RecordId` in `schemas.py`, a 422). `closed_days` is limited to 36,500. An `X-Client-Date` outside 2000 to 2100 falls back to the UTC date. Tests in `test_review_fixes.py` |
| 2 | Each request reads, then writes, in a deferred SQLite transaction, so overlapping writes could fail with "database is locked" (500) | Every transaction starts with `BEGIN IMMEDIATE` (`core/db.py`), so the write lock is taken at the first read. Test opens a second connection to prove it |
| 3 | Findings 4, 5 and 6 of the first review were fixed by editing `spec.md` instead of the code | Reasons are sound (65% muted text fails 4.5:1 contrast). Spec edits confirmed by the author |
| 4 | `hidden_count` on pipeline columns was in the API but not in the spec | Added to the API table in `spec.md` |
| 5 | Nit: `IntegrityError` import out of order in `contacts.py` and `organizations.py` | Import order fixed |
| 6 | Nit: the funnel counted a deal created directly as Lost (no stage history) as having reached New | A Lost deal with no stage history is left out of the funnel. Test added |
