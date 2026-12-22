# Sample data and testing

The data a new database starts with, and what the tests cover.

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

`--large` generates the R8 sizes for performance checks.

## Testing

`npm test` runs all three runners. CI runs `npm run check:quick` on every push, which leaves out Playwright, so the end-to-end tests run only on your own computer.

- **pytest:**
  - The rules: required fields, formats, duplicates with case and spaces, out-of-range input.
  - Stage moves: probability, close date, the reopen rules, automatic entries, status upgrade and no downgrade.
  - The three delete cascades and their entries, and that each is one transaction.
  - Timeline merging, labels and paging.
  - Dashboard figures against hand-worked data.
  - Position renumbering.
  - "Today" taken from `X-Client-Date`, with the UTC fallback.
  - The sample data following the rules, and persistence across a restart.
  - The committed OpenAPI file matching the backend.
  - Response times at the `--large` size.
- **Vitest:**
  - Formatting (money, dates, relative follow-up labels).
  - Late and overdue logic.
  - Form validation, using the same `shared/validation-cases.json` as pytest.
  - Pipeline total calculations after a move (`applyMove`).
  - Reading, saving and applying the mode in `theme.ts` (including a missing or invalid stored value), the toggle's label and icon, a contrast check that every text and surface pairing in `tokens.css` meets 4.5:1 in both modes,
  - Search, the API client, query invalidation, and the delete dialog, deal form, organization form and quick search.
- **Playwright (installed Chrome):**
  - Every test resets the data first, fails on any console error (except the 409 and 422 responses the forms handle), and fails if the page requests anything outside localhost.
  - The dashboard loads with sample data and its figures match the API.
  - The mode toggle: it starts in light mode, switching sets dark mode on the page, and the choice is still there after a reload and on another page. Switching back works the same way.
  - Adding, searching, sorting, editing and deleting in each list, and checking it after a refresh.
  - The duplicate and required-field messages.
  - The contact status filter.
  - Dragging a card across and within columns, by mouse and keyboard, and checking it after a refresh.
  - The reopen dialog, its cancel, and a refused move.
  - Logging an activity and follow-up, and seeing it on the dashboard.
  - Winning a deal and seeing the contact become a customer.
  - Deleting an organization and seeing "No organization".
  - `npm run seed` bringing back the sample data.
