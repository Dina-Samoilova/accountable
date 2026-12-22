# Plan: sign-in, search and a user menu

How `intent.md` gets built. What the product does is in `docs/spec.md` and `docs/specs/`, mostly `sign-in.md`, `search.md`, `architecture.md` and `testing.md`. This plan doesn't repeat it.

Two decisions made after the intent was agreed:
- There is one Supabase project, shared by Render and your own computer. No second one for development.
- CI also runs the backend tests against a throwaway Postgres. The intent says the tests keep their own SQLite databases. That still holds for `npm run check`, and this is an extra run on top.

## Files that change

Each file belongs to one part, and only that part edits it, in every phase. An agent that needs a change in another part's file asks the lead. New files are marked (new), removed ones (removed).

### Part 0: Shared files (the lead, not a separate agent)

The files that join the parts together. The lead edits them at the start and end of each phase.

- Dependencies: `pyproject.toml`, `uv.lock`, `frontend/package.json`, `package-lock.json`
- `package.json`: `dev:test`, `build`, `start` and `test:postgres` scripts, and `scripts/` added to the format commands
- `eslint.config.mjs`: ignore `frontend/dist`, which is build output
- `.env.example` (new), `render.yaml` (new)
- `.github/workflows/ci.yml`: a second job with a Postgres service
- `backend/main.py`: startup and joining the routers
- `backend/crm/schemas.py`: the new fields, and the shapes for search, config and me
- `frontend/src/api/openapi.json`, `schema.d.ts` (both generated), `types.ts`, `keys.ts`, `keys.test.ts`
- `frontend/src/test-utils.tsx`
- `frontend/src/app/main.tsx`, `App.tsx`, `App.module.css`, `app.test.tsx`
- `frontend/src/app/TopBar.tsx`, `TopBar.module.css` (new)
- `docs/STATUS.md`, `docs/TECH_STACK.md`, `AGENTS.md` (what CI runs), `.claude/agents/ui-check.md`, and any spec file that turns out to be wrong

### Part A: Database and token check (backend)

- `backend/core/settings.py`, `backend/core/db.py`, `backend/core/errors.py`
- `backend/core/auth.py` (new): checks the token, gives routes the signed-in person, names and initials, `/api/config` and `/api/me`
- `backend/core/frontend.py` (new): serves the built frontend
- `backend/serve.py` (new): what `npm start` runs
- `backend/testing.py` (new): the reset route and the stand-in for Supabase Auth, loaded only with `ACCOUNTABLE_E2E=1`
- `backend/migrations/` (new): Alembic's setup and one first migration with everything this change needs, including `name_key` on contacts and deals
- `backend/crm/tables.py`, `backend/seed.py`
- `backend/tests/`: `conftest.py`, `test_health.py`, `test_performance.py`, `test_persistence.py`, `test_seed.py`, `test_testing_route.py`, and new `test_auth.py`, `test_people.py`, `test_settings.py`, `test_migrations.py`, `test_seed_command.py`, `test_frontend.py`, `test_postgres.py`

### Part B: Records (backend)

- `backend/crm/`: `organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `timeline.py`, `pipeline.py`, `dashboard.py`, `rules.py`
- `backend/tests/`: the existing tests for those files (`test_activities.py`, `test_contacts.py`, `test_dashboard.py`, `test_deals.py`, `test_deletes.py`, `test_organizations.py`, `test_pipeline.py`, `test_positions.py`, `test_review_fixes.py`, `test_rules.py`, `test_stage_moves.py`, `test_timeline.py`, `test_today.py`), and new `test_added_by.py`

### Part C: Sign-in screen (frontend)

- `frontend/src/api/auth.ts`, `auth.test.ts` (new): the only file that uses supabase-js
- `frontend/src/api/client.ts`, `client.test.ts`: send the token, handle a `401`
- `frontend/src/app/SessionGate.tsx`, `SessionGate.test.tsx` (new): shows the app or the sign-in screen
- `frontend/src/app/SignInScreen.tsx`, `SignInScreen.module.css`, `SignInScreen.test.tsx` (new)

### Part D: Who added it (frontend)

- `frontend/src/components/PersonName.tsx`, `PersonName.test.tsx` (new): a name with the email on hover
- `frontend/src/lib/format.ts`, `format.test.ts`: the local date of a UTC timestamp
- `frontend/src/crm/organizations/OrganizationPage.tsx`, `contacts/ContactPage.tsx`, `deals/DealPage.tsx` and their tests
- `frontend/src/crm/activities/TimelineEntry.tsx`, `TimelineEntry.test.tsx`, `activities.module.css`

### Part E: Dashboard (frontend)

Phase 1 adds names to recent activity. Phase 2 removes the quick search.

- `frontend/src/crm/dashboard/RecentActivity.tsx`, `DashboardPage.tsx`, `dashboard.module.css`, `dashboardParts.test.tsx`, `DashboardPage.test.tsx`
- `QuickSearch.tsx`, `QuickSearch.test.tsx`, `QuickSearchKeys.test.tsx`, `searchRecords.ts` (all removed, once Part F has moved over the test cases that still apply)

### Part F: Search

- `backend/crm/search.py`, `backend/tests/test_search.py` (new)
- `frontend/src/crm/search/` (new): `RecordSearch.tsx`, `api.ts`, `search.module.css`, `RecordSearch.test.tsx`
- The "Filter ..." labels: `ContactsList.tsx`, `DealsList.tsx`, `OrganizationsList.tsx`, `PipelinePage.tsx` and their tests

### Part G: User menu and theme (frontend)

- `frontend/src/app/UserMenu.tsx`, `UserMenu.module.css`, `UserMenu.test.tsx` (new)
- `frontend/src/lib/theme.ts`, `theme.test.ts`, `frontend/index.html`
- `frontend/src/app/Rail.tsx`, `Rail.module.css`
- `frontend/src/app/ThemeToggle.tsx`, `ThemeToggle.module.css`, `ThemeToggle.test.tsx` (removed)

### Part H: End-to-end tests

- `playwright.config.ts`, `e2e/fixtures.ts`, `e2e/helpers.ts`, every spec in `e2e/`
- New: `e2e/auth.setup.ts`, `e2e/sign-in.spec.ts`, `e2e/people.spec.ts`, `e2e/search.spec.ts`
- `scripts/dev-test.mjs` (new): starts the app for ui-check. It is a script because setting environment variables inline doesn't work the same on Windows. It uses ports 8002 and 5175, so it can run beside `npm run dev` and the tests

### New dependencies

| Package | Why |
|---|---|
| `psycopg[binary]` | SQLAlchemy needs a driver for Postgres |
| `alembic` | Migrations, from SQLAlchemy's own authors. The live data can't be rebuilt from scratch when a table changes |
| `pyjwt[crypto]` | Checks token signatures. This shouldn't be hand-written |
| `python-dotenv` | Reads `.env`, and does nothing on Render, where there isn't one |
| `@supabase/supabase-js` | Sign-in, renewing the session and keeping it between visits |

## Order of work

`npm run check` passes at the end of every phase, and the next phase doesn't start until it does.

### Before the hand checks: set up by the person

Agents can't do these, and coding can start without them. They are needed by step 1.6.

- Create the Supabase project in the region nearest Render's, and make the settings under "Supabase project" in `architecture.md`: sign-ups off, Data API off, session pooler address.
- Check that the project uses asymmetric signing keys.
- Add at least two people in the dashboard.
- Put the three settings in `.env`. A project hook stops agents from editing that file.

### Phase 1: Sign-in and the database

1. **Lead: agree the shapes.** Add the dependencies and the fields in `schemas.py`, regenerate the frontend types and update `test-utils.tsx`. Parts A to E work from these agreements:
   - A person in an API answer is `{name, email}`.
   - Backend functions that write take the person's email as `by`, next to `today`. It is `None` for sample data. It is passed openly, the way `today` is, so nothing is hidden in the connection.
   - `created_by` and `updated_by` are set wherever `created_at` and `updated_at` are.
   - Timestamps leave the API marked as UTC.
2. **Part A: the database.** In this order:
   - Settings: with `ACCOUNTABLE_DB` set, `.env` isn't read at all. Settings are checked when the app starts, not when it is imported, so `npm run types` works without them.
   - The engine for each database, the write lock, a small connection pool (at most 5) and a check that a connection is still alive before using it.
   - The first migration, then the startup step: lock, migrate and, if there were no tables, add the sample data, all in one transaction.
   - `seed` empties the tables instead of dropping them, and asks for `wipe` first.
   - The tests start from one migrated database file, copied for each test, so migrations don't run 171 times.
   - The same tests can run on Postgres. When `ACCOUNTABLE_TEST_POSTGRES` holds an address, `conftest.py` uses that database and empties it before each test. It refuses any host but `localhost`, so it can never empty Supabase. Tests that are about SQLite itself, and the timing tests, are skipped there and say why.
3. **Part A: the token check**, with `/api/config`, `/api/me` and the stand-in. The check is put on every router in one place, so a new route is closed unless someone opens it.
4. **In parallel, after step 2:**
   - Part B: `by` on every write, `name_key` on contacts and deals, the names in every answer, and the Postgres fixes under Risks (3).
   - Part C: the sign-in screen and the session.
   - Parts D and E: names on record pages, timelines and recent activity.
   - Part H: sign-in for the end-to-end tests, then `sign-in.spec.ts`, `people.spec.ts` and `scripts/dev-test.mjs`.
5. **Lead: join up.** `main.py`, `main.tsx` and `App.tsx`, then `npm run check`. Add the Postgres job to CI, and get it passing on a push before the next step. Pushing needs the person's go-ahead.
6. **Lead and the person: check by hand on Supabase**, with the first half of the hand checks under Proof. This is before phase 2, to catch what only Supabase itself can show: its pooler, its sign-in and its public API.

Signing out has no button until phase 3. The function behind it is built and tested here.

### Phase 2: Search

1. **Part F:** the search route and its tests.
2. **Lead:** add the route in `main.py`, regenerate the types, add its query key.
3. **In parallel:** Part F builds the search box and renames the list filters. Part H writes `search.spec.ts` and updates the helpers that find a list's box by the name "Search".
4. **Lead:** `TopBar` with the search box, on every page.
5. **Part E:** remove the quick search from the dashboard. Then `npm run check`.

### Phase 3: User menu

1. **In parallel:** Part G adds System to `theme.ts` and the script in `index.html`, and builds the menu. Part H rewrites `theme.spec.ts` for the menu and adds signing out.
2. **Lead:** put the menu in `TopBar`.
3. **Part G:** remove the toggle from the rail. Then `npm run check`.
4. **ui-check** against `npm run dev:test`, in light and dark mode, once the lead has updated its instructions: the address, signing in, and the menu in place of the toggle.

### Phase 4: Deploy and finish

1. **Lead:** `render.yaml`, checked against Render's current Blueprint docs, and the second half of the hand checks with `npm run build` and `npm start`.
2. **Reviewer** agent against `docs/REVIEW.md`, fixes, then `docs/IMPROVE.md`.
3. **Lead:** update `docs/STATUS.md` and `docs/TECH_STACK.md`, and check that the spec matches what was built. `npm run check` once more.
4. **The person:** create the service in Render and enter the settings, then merge. Check the live address while signed in and signed out.

## Risks

1. **Your computer and Render share the live database.** Running a branch with a new migration changes the live tables while Render still has the old code. This change is safe, because the database starts empty. For later changes, use `npm run dev:test` until the migration is ready to deploy, and keep migrations to additions that the old code can live with. The person has chosen to keep one project.
2. **An open door to the data.** Any of these would expose it: sign-ups left on, tables readable through Supabase's Data API, a route that skips the token check, or the test sign-in running in production. In order, the answers are a hand check, row level security in the migration, a test that goes through every route, and a refusal to start with `ACCOUNTABLE_E2E=1` on anything but SQLite.
3. **SQLite and Postgres differ, and `npm run check` only sees SQLite.** The Postgres job in CI covers the rest, but only after a push, so a green check on your computer isn't the whole answer. Wait for CI before merging. Known differences, all in Parts A and B:
   - Dashboard totals overflow 32-bit integers, so ids and values are 64-bit.
   - Postgres returns sums of 64-bit integers as decimals, so they are turned back into whole numbers.
   - After a duplicate error, Postgres refuses more queries in that transaction. The insert goes in a savepoint so the duplicate message still works.
   - Postgres refuses text with a zero byte, so `rules.py` strips it.

   Plain Postgres isn't quite Supabase: it has no pooler and none of Supabase's own roles. Step 1.6 covers those. CI uses the same major version of Postgres as the Supabase project.
4. **Too many connections.** Supabase's session pooler allows about 15 by default, and SQLAlchemy can open 15 by itself. With your computer and Render both connected, the app would start failing. That is why each copy opens at most 5.
5. **Distance to the database.** Every query is a trip over the internet. Seeding makes hundreds of them one row at a time, so the first start could be slow enough for Render to give up on it. Part A inserts the sample rows in groups if it takes more than 10 seconds against Supabase. The first start is done from your own computer, so Render finds the tables ready.
6. **The one-second rule.** `test_performance.py` already needs 1.12s to set up, and two others take over 0.8s (`test_positions.py`, `test_timeline.py`). Part A measures where the time goes and speeds up the large data set. Part B builds the rows for the other two directly instead of through the API. If the large set still can't be made in a second, ask the person. Don't shrink it, because R8 names its size.
7. **Old signing keys.** With the older shared-secret kind, Supabase publishes no public key and every request would be refused. The setup list checks for this.
8. **Sessions ending in the middle of work.** The browser asks supabase-js for a current token before every request, so an expired one is renewed first. A half-filled form is lost only if the session has really ended.
9. **The dashboard gets taller by 52px.** It was designed to fit one screen. ui-check looks at it at 1440 by 900. If the last row is cut off, tighten the spacing between panels before anything else.
10. **Render's build.** It needs both Python with uv and Node, and Vite is a development dependency that a production install skips. The build command has to include those. If the Python runtime's Node is too old, set the version in `render.yaml`.

## Proof

### Unit tests: backend (pytest)

| File | What it proves |
|---|---|
| `test_auth.py` | Every route in the app's own list answers `401` without a token, apart from health and config. The same for a token that is expired, signed with another key, unsigned, from another issuer, for another audience or without an email. `503` when the public keys can't be fetched. A person named in the body or another header is ignored. Config holds only the address and the publishable key |
| `test_people.py` | Names and initials: one word, two, three, hyphens, underscores, capitals. "Sample data" when there is no email |
| `test_added_by.py` | Adding and editing by two different people, for organizations, contacts, deals and activities. A move, a ticked follow-up, a win that upgrades a contact, and a delete that unlinks records all set the last person to change it. Automatic entries show who caused them. Editing a sample record keeps "Sample data" as who added it |
| `test_settings.py` | A missing setting stops the start and is named. `ACCOUNTABLE_DB` wins over `DATABASE_URL`, and `.env` isn't read. `ACCOUNTABLE_E2E=1` with Postgres refuses to start |
| `test_migrations.py` | The migrations build the same tables, columns and indexes as `tables.py`. Running them twice changes nothing. A failed one leaves the database as it was |
| `test_seed.py`, `test_persistence.py` | The sample data follows every rule and arrives with the first start. An emptied database stays empty after a restart, which replaces today's test that expects it to fill up again |
| `test_seed_command.py` | It names the database and host and never the password. `wipe` goes ahead. Anything else, or no answer, changes nothing |
| `test_search.py` | Part of a name, any case, "émile" finding "Émile", several words, `%` and `_`, 5 in each group, order, an empty search, a search that is too long |
| `test_frontend.py` | A page address gets `index.html`, a file gets the file, an unknown `/api` address gets a JSON `404`, and a path can't climb out of the folder |
| `test_testing_route.py` | The reset route and the stand-in sign-in exist only with `ACCOUNTABLE_E2E=1` |
| `test_postgres.py` | Runs only on Postgres. Row level security is on for every table, including Alembic's. Two writes at once wait for each other, and card positions stay sound. Two copies starting at once migrate and add the sample data only once |
| `test_dashboard.py`, `test_pipeline.py` | Added: totals stay exact above the 32-bit limit |
| The rest | Pass with a signed-in client and otherwise unchanged expectations |

**On Postgres:** a second CI job, beside the current one, starts an empty Postgres and runs all of the tests above against it with `npm run test:postgres`. It needs no secret, because the database exists only for that run. It isn't part of `npm run check`, which needs nothing but Node, uv and Chrome. Anyone with Postgres on their own computer can run it there too.

### Unit tests: frontend (Vitest)

| File | What it proves |
|---|---|
| `auth.test.ts`, `client.test.ts` | The token goes with every request. A `401` ends the session. Signing out clears the cached records and ends only this browser's session |
| `SessionGate.test.tsx` | Signed out shows the sign-in screen, signed in shows the page that was asked for, and an ended session shows its message |
| `SignInScreen.test.tsx` | Empty fields, a refused sign-in, no connection, Enter submits, the button is disabled while waiting |
| `PersonName.test.tsx`, `TimelineEntry.test.tsx`, the three record page tests, `dashboardParts.test.tsx` | Who added and changed each thing, "changed by" only when it is someone else, and the email on hover |
| `format.test.ts` | A UTC timestamp shows as the local date, near midnight too |
| `RecordSearch.test.tsx` | Grouped results, the keyboard, no results, a failed search, and an older answer not replacing a newer one |
| The list and pipeline tests | The filters still work under their new labels |
| `UserMenu.test.tsx`, `theme.test.ts` | Initials, name and email, the current choice checked, signing out. System follows the device live, a saved `light` or `dark` still works, and a missing value means light |
| `app.test.tsx` | The top bar is on every page |
| `contrast.test.ts` | Unchanged. It already covers white on Midnight, which the initials button uses |

### End-to-end tests (Playwright)

`auth.setup.ts` signs in Jane Smith and Sam Lee once through the real sign-in screen. The other tests start from those saved sessions, so they don't each repeat it. Requests outside localhost still fail a test, which proves Supabase is never touched.

| File | What it proves |
|---|---|
| `sign-in.spec.ts` | Signed out, every page shows the sign-in screen. A wrong password is refused. Signing in opens the page that was asked for, and a reload keeps the session. Signing out goes back to the sign-in screen (phase 3) |
| `people.spec.ts` | Jane adds a record and Sam edits it, and both names show on the page and the timeline |
| `search.spec.ts` | Finds an organization, a contact and a deal from the top bar by part of a name, in the wrong case, and opens each |
| `theme.spec.ts` | Light at first, Dark is kept after a reload and on other pages, System follows the device when it changes, and no flash of the wrong mode |
| `seed.spec.ts` | `npm run seed` with `wipe` typed, and with something else |
| The existing specs | Everything works as before when signed in |

### By hand, against Supabase

First half, at step 1.6:
- The first start creates the tables and the sample data, and a second start adds nothing.
- Sign in as each of two people. Add, edit, move and delete a record of each kind, and save a duplicate name.
- Supabase's security advisor shows no table open to the public, and reading a table with only the publishable key is refused.
- Trying to sign up with the publishable key is refused.

Second half, in phase 4:
- `npm run build` and `npm start`: every page, a reload on a record page, search with an accented name, the menu, signing out.
- The same on the onrender.com address, including the first visit after it has been asleep.

### Success criteria

| Criterion in `intent.md` | Proved by |
|---|---|
| 1. `npm run check` never touches Supabase | `test_settings.py`, the localhost rule in Playwright, and a run with `.env` in place. CI is the run without it |
| 2. Signed out, everything refuses | `test_auth.py`, `sign-in.spec.ts` |
| 3. Who added every record and activity | `test_added_by.py`, `people.spec.ts` |
| 4. Search | `test_search.py`, `search.spec.ts` |
| 5. Theme | `theme.test.ts`, `theme.spec.ts` |
| 6. Runs the way Render runs it | The second half of the hand checks |

Every unit test under a second is checked with the slowest-tests report from pytest and Vitest, setup included, at the end of each phase.
