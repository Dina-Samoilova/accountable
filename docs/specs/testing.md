# Sample data and testing

The data a new database starts with, how the tests stay away from Supabase, and what they cover.

## Sample data

`backend/seed.py` builds the data from a fixed random seed, with dates set relative to the UTC date when it runs, so the screens look current whenever it's run. Times of day are never later than the moment it runs, so sample rows never outrank activity the app writes afterwards:

- 10 organizations across software, healthcare, logistics, retail, finance and manufacturing.
- 25 contacts across all three statuses, each with an email (and most with a phone).
- 30 deals from $2,000 to $20,000:
  - About 8 won and 5 lost, spread over the past 12 months.
  - The rest open at every stage, closing over the next 4 months.
  - 3 or 4 of them late.
  - Each with a stage history that matches its current stage.
- Over 70 logged activities over the past 12 months, including about 6 follow-ups due in the next 14 days and 4 overdue, plus the automatic entries.
- It follows every rule in R2, and a test checks this.
- It shows "Sample data" as who added it and who last changed it (R11.4 in `sign-in.md`).

`--large` generates the R8 sizes for performance checks.

## Tests and Supabase

- No test uses Supabase or the internet, and none needs a setting or a secret. They give the same result with or without a `.env`. CI has no secrets.
- Every test database on your own computer is a temporary SQLite file.
- CI also runs the backend tests against a throwaway Postgres that exists only for that run (`npm run test:postgres`). The tests empty the database they are given, so they refuse any host but `localhost`. Tests about SQLite itself, and the timing tests, are skipped there. This run isn't part of `npm run check`.
- The end-to-end tests sign in through the real sign-in screen. In place of Supabase Auth, the test server has a small stand-in with two made-up people, Jane Smith and Sam Lee, that signs tokens with a key made when it starts. The backend checks those tokens with the same code as real ones.
- ui-check signs in the same way, against `npm run dev:test`, so it never sees the team's records or a real password.
- What is particular to Supabase (its pooler, its sign-in and its public API) is checked by hand before a merge, with `npm run build` and `npm start`.

## Testing

Every pytest and Vitest test runs in under a second on your own computer, setup included, because CI runs on a much slower machine. `npm test` runs all three runners. On every push, CI runs `npm run check:quick` and, in a second job, the backend tests on Postgres. It leaves out Playwright, so the end-to-end tests run only on your own computer.

- **pytest:**
  - The rules: required fields, formats, duplicates with case and spaces, out-of-range input.
  - Stage moves: probability, close date, the reopen rules, automatic entries, status upgrade and no downgrade.
  - The three delete cascades and their entries, and that each is one transaction.
  - Timeline merging, labels and paging.
  - Dashboard figures against hand-worked data.
  - Position renumbering.
  - Sign-in: every route refuses a missing, expired, wrongly signed or wrong-audience token, apart from health and config. The test goes through the app's own list of routes, so a new route can't be missed.
  - Who added and last changed each kind of record, including automatic entries and sample data, and that a request can't set them.
  - Names and initials from email addresses.
  - Search: part of a name, any case, accented letters and where they sort, several words, `%` and `_`, and the limit in each group.
  - The migrations building the same tables as `backend/crm/tables.py`.
  - The seed command's confirmation, and that it changes nothing without one.
  - On Postgres only: row level security on every table, writes waiting for each other, and two copies starting at once.
  - The app refusing to start with a missing setting, or with `ACCOUNTABLE_E2E=1` on Postgres.
  - The built frontend: a page address gets `index.html`, and an unknown `/api` address gets a 404.
  - "Today" taken from `X-Client-Date`, with the UTC fallback.
  - The sample data following the rules, and persistence across a restart.
  - The committed OpenAPI file matching the backend.
  - Response times at the `--large` size.
- **Vitest:**
  - Formatting (money, dates, relative follow-up labels).
  - Late and overdue logic.
  - Form validation, using the same `shared/validation-cases.json` as pytest.
  - Pipeline total calculations after a move (`applyMove`).
  - Reading, saving and applying the mode in `theme.ts` (including System, and a missing or invalid stored value), and a contrast check that every text and surface pairing in `tokens.css` meets 4.5:1 in both modes.
  - The sign-in screen and its messages, the user menu, and going back to sign-in after a `401`.
  - List filtering, the API client, query invalidation, and the delete dialog, deal form, organization form and top bar search.
- **Playwright (installed Chrome):**
  - Every test resets the data first, fails on any console error (except the 409 and 422 responses the forms handle), and fails if the page requests anything outside localhost.
  - The dashboard loads with sample data and its figures match the API.
  - Signing in and out: every page shows the sign-in screen when signed out, a wrong password is refused, and a reload keeps the person signed in.
  - The theme choice: it starts in light mode, choosing Dark sets dark mode on the page, and the choice is still there after a reload and on another page. System follows the device's setting when it changes.
  - Finding an organization, a contact and a deal from the top bar.
  - One person adding a record and another editing it, with both names on the page.
  - Adding, searching, sorting, editing and deleting in each list, and checking it after a refresh.
  - The duplicate and required-field messages.
  - The contact status filter.
  - Dragging a card across and within columns, by mouse and keyboard, and checking it after a refresh.
  - The reopen dialog, its cancel, and a refused move.
  - Logging an activity and follow-up, and seeing it on the dashboard.
  - Winning a deal and seeing the contact become a customer.
  - Deleting an organization and seeing "No organization".
  - `npm run seed` bringing back the sample data once `wipe` is typed, and changing nothing otherwise.
