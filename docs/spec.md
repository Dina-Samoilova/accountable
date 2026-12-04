# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design. The intent decides what to build. Where this spec adds a detail the intent doesn't mention, the detail is listed under Concerns so it can be checked. The stack is in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand`).

## Concerns

All twelve are answered, and the rest of the spec follows the answers. The numbers stay fixed so the rest of the spec can refer to them.

1. **What happens to a contact's own activities when the contact is deleted.** The intent covers the deals they were main contact on, but not the notes, calls and emails logged on the contact. *Agreed:* they're deleted with the contact, the same as a deal's activities, and the confirm dialog says how many will go.
2. **Dragging a deal that has no organization.** After an organization is deleted, its deals must get one on their next edit. *Agreed:* moving a card on the pipeline doesn't count as an edit, so it's allowed. Only saving the deal form asks for an organization.
3. **Six stages, five brand colors.** The brand gives five colors, and Raspberry is the alert color, which late deals and overdue follow-ups need. *Agreed:* the four open stages use Sea Green, Marigold, Coral and Cerulean in that order. Won uses Midnight, and Lost uses a muted grey-blue. Raspberry is kept for "late" and "overdue" only.
4. **Won and Lost columns at full size.** With 2,000 deals, most will eventually be Won or Lost, and a board with over a thousand cards gets slow to render and drag. *Agreed:* the Won and Lost columns show deals closed in the last 90 days, with a "Show all" link at the bottom of each. "Show all" switches both columns together, because the board has one `closed_days` setting. The column totals still count every Won or Lost deal, and the board's totals already leave them out.
5. **What "value reaching each stage" means in the funnel.** *Agreed:* a deal reaches a stage if it's at that stage now, has been there before (going by its stage-change history), or is at a later open stage or Won. Lost deals count for the stages they reached before they were lost. The funnel covers deals created in the last 12 months.
6. **Email or phone is required for every contact.** That means a lead known only by name can't be saved. *Agreed:* keep it as it is. The form says "Add an email or a phone number" so the reason is clear.
7. **Main contact from another organization.** The intent doesn't say whether a deal's main contact has to work at the deal's organization. *Agreed:* any contact is allowed. The picker lists the organization's contacts first.
8. **Which timeline a deal's activities show on when its main contact changes.** *Agreed:* they follow the current main contact. Changing the main contact moves the deal's activities to the new contact's timeline, and taking the main contact off removes them from any contact's timeline. Automatic status entries stay on the contact they were written for.
9. **Activity dates.** *Agreed:* an activity's date is a date with no time, and it may be in the future (such as a planned call). Entries on the same date are ordered by when they were saved, newest first.
10. **Which time zone "today" uses.** *Agreed:* the backend runs in UTC and stores every timestamp in UTC. "Today" belongs to the browser: the frontend sends its local date with each request in an `X-Client-Date` header (`2026-12-04`), and the backend uses that date for anything that depends on today (close dates on Won or Lost, late deals, overdue follow-ups, the dashboard months). If the header is missing, the backend falls back to the UTC date. This keeps working unchanged after the move to Render.
11. **Changing the stage from the deal form.** *Agreed:* this works the same as dragging. It writes the "Moved from" entry, sets the probability, sets or clears the close date, and puts the card at the top of its new column. Reopening from the form asks for the new expected close date in the same form.
12. **Revenue won by month.** *Agreed:* the dashboard's month charts cover the current month and the 11 before it, by close date.

## Requirements

Numbering keeps requirements easy to refer to in the plan and tests.

### R1. Records

**R1.1 Organization:** name (required, unique), website, industry, notes. Industry is free text with suggestions from the values already used.

**R1.2 Contact:** name (required), email, phone, job title, organization (optional), status (required: Lead, Qualified or Customer). Email or phone is required. Email is unique when filled in.

**R1.3 Deal:** name (required), organization (required when saving the form), main contact (optional), stage (required), value in whole US dollars (required, 0 or more), probability (0 to 100, whole percent), expected or actual close date (required while open), position in its column.

**R1.4 Activity:** type (Note, Call or Email), description (required), date (required), exactly one of contact or deal, follow-up date (optional), done (only meaningful with a follow-up date).

**R1.5 Automatic entries:** stage changes, status changes caused by winning a deal (R3.5) and notes about deleted records. Editing a contact's status by hand writes no entry. They show on timelines and in recent activity, look different from logged activities, and can't be edited or deleted.

### R2. Rules for saving

- R2.1 Required fields as in R1. Errors show under the field, in plain words, such as "Add a name" or "Add an email or a phone number".
- R2.2 Emails need one `@` with text on both sides and a dot in the domain. Websites need a domain with a dot. A website without `http` gets `https://` added.
- R2.3 Duplicate organization names and contact emails are refused. The comparison ignores capital letters and spaces at either end. The message names the existing record and links to it: "Acme Corp already exists."
- R2.4 Values are whole dollars from $0 to $100,000,000. Probability is 0 to 100.
- R2.5 The backend checks every rule. The frontend checks the same rules first so the user sees errors before saving, but the backend's answer is final.

### R3. Stage and status changes

- R3.1 Every stage change (drag or form) writes an automatic entry on the deal, "Moved from Proposal to Negotiation", which also shows in recent activity.
- R3.2 The deal takes the new stage's usual probability: New 5%, Qualified 20%, Proposal 50%, Negotiation 70%, Won 100%, Lost 0%. A probability set by hand is kept until the stage changes.
- R3.3 Moving to Won or Lost sets the close date to today. The date can be edited after.
- R3.4 Moving from Won or Lost to an open stage clears the close date and asks for a new expected close date, which must be today or later. On the pipeline that's a small dialog; cancelling puts the card back where it was and changes nothing.
- R3.5 Winning a deal with a main contact whose status is Lead or Qualified makes them a Customer and writes "Status changed from Lead to Customer (Acme website rebuild won)" on the contact. Status is never lowered automatically, including when the deal is reopened.
- R3.6 A deal is late when it's open and its expected close date is before today.
- R3.7 "Today" is the date in the browser's time zone, sent to the backend with each request (Concern 10).

### R4. Deleting

Each delete opens a confirm dialog that names the record and says what happens to linked records, with counts:

- R4.1 Organization: "Its 3 contacts and 5 deals will be kept with no organization." Each contact and deal gets the automatic entry "Organization Acme Corp (deleted)".
- R4.2 Contact: "The 2 deals where Jane Smith is main contact will be kept with no main contact. Jane Smith's 6 activities will be deleted." Each of those deals gets "Main contact Jane Smith, CFO (deleted)" (job title left out if there isn't one).
- R4.3 Deal: "Its 4 activities will be deleted."
- R4.4 Activity: a plain confirm. Automatic entries have no delete.

Each delete, with its linked changes, happens in one database transaction.

### R5. Screens

- R5.1 Dashboard (landing page, `/`).
- R5.2 Organizations list (`/organizations`) and organization page (`/organizations/:id`).
- R5.3 Contacts list (`/contacts`, with a status filter) and contact page (`/contacts/:id`).
- R5.4 Deals list (`/deals`) and deal page (`/deals/:id`).
- R5.5 Pipeline (`/pipeline`).

Every list has a search box, sortable columns, an Add button, and Edit and Delete on each row. Clicking a row opens the record's page.

### R6. Formats

- R6.1 Dates: "Dec 4, 2026". Month labels on charts: "Dec 2026" or "Dec" where space is short.
- R6.2 Money: "$12,500", no cents. Large totals on the dashboard may use "$1.2M" with the full figure in a tooltip.
- R6.3 Percent: "50%".
- R6.4 Relative follow-up labels on the dashboard: "Overdue by 3 days", "Due today", "Due in 5 days".

### R7. Running and data

- R7.1 `npm run dev` starts the backend and frontend and prints the address to open. It works on Mac, Linux and Windows and needs no internet after install.
- R7.2 The database is a SQLite file at `data/accountable.db`. A new or missing database is filled with the sample data on start.
- R7.3 `npm run seed` resets the database to the sample data.
- R7.4 Fonts are installed as npm packages (Fontsource) so the app works offline.

### R8. Performance

With about 1,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities:

- R8.1 Lists load in under 1 second and search and sort respond in under 100 ms.
- R8.2 Record pages and timelines load in under 500 ms.
- R8.3 The dashboard loads in under 1 second.
- R8.4 Dragging on the pipeline stays smooth and the totals update at once.

A test script fills a database to this size so these can be checked (`npm run seed -- --large`).

## Design

### Architecture

```
browser  ──>  Vite dev server (frontend/, port 5173)  ──/api proxy──>  FastAPI (backend/, port 8000)  ──>  SQLite (data/accountable.db)
```

- **Frontend:** React, TypeScript, Vite. Libraries:
  - React Router for pages.
  - TanStack Query for fetching and caching. Each change invalidates the queries it affects, so the dashboard and lists are always current.
  - TanStack Table for the lists, with TanStack Virtual for long tables.
  - dnd-kit for the pipeline.
  - Recharts for the charts.
  - Radix UI primitives for dialogs, dropdowns, popovers and tooltips.
  - React Hook Form with Zod for forms.
  - date-fns for dates.
  - lucide-react for icons.
  - sonner for short confirmations ("Deal saved").
  - Fontsource for Instrument Sans, Instrument Serif and JetBrains Mono.
- **Backend:** FastAPI, SQLAlchemy Core (no raw SQL, no ORM models), Pydantic for request and response shapes, uvicorn.
- **Root scripts:**
  - `npm run dev` uses `concurrently` to start `uv run uvicorn backend.main:app --reload --port 8000` and `vite`, and prints the address to open.
  - `npm run seed` runs `uv run python -m backend.seed`.
  - `npm run types` writes the backend's OpenAPI schema to `frontend/src/api/openapi.json` and generates `schema.d.ts` from it, so the frontend's types follow the backend.
  - `npm test` runs pytest, Vitest and Playwright in turn and fails if any fails.
- **Test database:** set by the `ACCOUNTABLE_DB` environment variable. Tests point it at a temporary file, so they never touch `data/accountable.db`. The end-to-end tests also set `ACCOUNTABLE_E2E=1`, which adds a reset route that exists in no other run.

### Folders

Code is split into a shared layer and one folder per product area. The MVP has one area, `crm`. Later areas (such as invoicing) get their own folders beside it. Shared code never imports from a product area. `docs/plan.md` lists every file.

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
  lib/             format.ts (money, dates), dates.ts (today), search.ts
  styles/          tokens.css, global styles
  crm/             one folder per section (organizations, contacts, deals,
                   activities, pipeline, dashboard) with its pages, form, hooks and logic
e2e/
shared/            validation-cases.json, checked by both pytest and Vitest
data/              the SQLite file (ignored by git)
```

### Data model

All tables have `id` (integer primary key), `created_at` and `updated_at` (UTC timestamps).

**organizations**
- `name`, `name_key` (lowercased and trimmed, unique index)
- `website`, `industry`, `notes`

**contacts**
- `name`, `email`, `email_key` (unique index, null when no email)
- `phone`, `job_title`
- `organization_id` (null when none or deleted)
- `status` (`lead`, `qualified`, `customer`)

**deals**
- `name`, `organization_id` (nullable in the database, so an organization can be deleted), `contact_id` (main contact, nullable)
- `stage` (`new`, `qualified`, `proposal`, `negotiation`, `won`, `lost`)
- `value` (integer dollars), `probability` (integer)
- `close_date` (date; nullable in the database, but the API requires it while the deal is open)
- `position` (real, order within the column; lower is higher on the board)

**activities**, one table for logged activities and automatic entries:
- `kind` (`note`, `call`, `email`, `stage_change`, `status_change`, `deleted_link`)
- `contact_id` or `deal_id`, exactly one set (a check constraint)
- `description`, `date`
- `follow_up_date`, `done`
- `from_value`, `to_value` (for stage and status changes, so the funnel and history can read them)
- `is_automatic` (true for the last three kinds)

Indexes: every foreign key, `activities(date)`, `activities(follow_up_date, done)`, `deals(stage, position)`, `deals(close_date)`.

Positions use fractional values: a card dropped between two cards takes the midpoint. When the gap gets too small (below 1e-9), the column is renumbered 1, 2, 3 in one transaction.

### API

JSON under `/api`. Every request from the frontend carries the `X-Client-Date` header with the browser's local date (R3.7), added in one place in `frontend/src/api/`. Errors return `422` with `{"errors": {"field": "message"}}` for rule failures, `409` with the existing record's id and name for duplicates, and `404` for missing records.

| Method and path | Purpose |
|---|---|
| `GET /api/organizations` | All organizations with contact count, deal count and open pipeline value |
| `POST /api/organizations`, `PATCH /api/organizations/{id}`, `DELETE ...` | Add, edit, delete |
| `GET /api/organizations/{id}` | One organization with its contacts and deals |
| `GET /api/organizations/{id}/delete-preview` | Counts for the confirm dialog |
| `GET /api/contacts?status=lead` | All contacts with organization name |
| `POST`, `PATCH`, `DELETE /api/contacts/{id}`, `GET .../delete-preview` | Add, edit, delete, counts |
| `GET /api/contacts/{id}` | One contact with organization and deals |
| `GET /api/deals` | All deals with organization and contact names, and a `late` flag |
| `POST`, `PATCH`, `DELETE /api/deals/{id}`, `GET .../delete-preview` | Add, edit (including stage), delete, counts |
| `GET /api/deals/{id}` | One deal |
| `POST /api/deals/{id}/move` | `{stage, before_id, after_id, close_date?}`: change stage and place in one call |
| `GET /api/pipeline?closed_days=90` | Cards by stage, with each column's total, expected revenue and `hidden_count` (closed deals left off by `closed_days`) |
| `GET /api/{organizations,contacts,deals}/{id}/timeline?cursor=` | Timeline, newest first, 50 entries a page |
| `POST /api/activities`, `PATCH`, `DELETE /api/activities/{id}` | Logged activities only; automatic entries return `403` |
| `PATCH /api/activities/{id}/done` | Mark a follow-up done or not done |
| `GET /api/dashboard` | Every figure on the dashboard in one response |

The lists return every row with only the columns the table shows. Searching and sorting happen in the browser, which stays well within R8 at 5,000 rows. Timelines page on the server because they can grow long.

### Timeline rules

- A contact's timeline: activities on the contact, automatic entries on the contact, and activities and automatic entries on deals where they're the current main contact, each labelled with the deal's name.
- A deal's timeline: its activities and automatic entries.
- An organization's timeline: everything on its contacts and its deals, each labelled with the contact or deal name. An entry that belongs to both (a deal activity whose main contact is at the organization) shows once, labelled with the deal.
- Order: date, then created time, newest first.

### Look and feel

Follows the brand skill. Light mode only, built for screens 1280px wide and up.

**Chosen look: mockup B, Midnight rail** (`docs/mockups/b-midnight-rail.html` and `.png`), with the follow-up checkboxes from mockup A. It was chosen for:
- its dark Midnight navigation rail
- its dense layout, which fits the whole dashboard on one screen
- the expected-revenue figure leading the page, next to the pipeline by stage
- pipeline column headings tinted in their stage color

The follow-ups take A's layout: a clear checkbox at the start of each row to mark it done, the description with its contact or deal under it, and the due label on the right. Mockups A and C stay in `docs/mockups/` for reference only.

**Tokens** (in `frontend/src/styles/tokens.css`, as CSS variables, so a dark mode can be added later by swapping values):

| Token | Value | Use |
|---|---|---|
| `--page` | `#F0F4F5` | Page background |
| `--panel` | `#FFFFFF` | Panels, cards, table, dialogs |
| `--ink` | `#073B4C` Midnight | Text, icons, Won |
| `--ink-muted` | Midnight at 72% (65% fails 4.5:1 contrast) | Labels, secondary text |
| `--line` | Midnight at 8% | Table row dividers only |
| `--primary` | `#06D6A0` Sea Green, Midnight text | Primary buttons, New stage |
| `--primary-text` | `#047A5B` darkened Sea Green | Sea Green used as text |
| `--secondary` | `#FFC145` Marigold, Midnight text | Qualified stage |
| `--secondary-text` | `#8A5D00` darkened Marigold | Marigold used as text |
| `--tertiary` | `#F78C6B` Coral, Midnight text | Proposal stage |
| `--info` | `#118AB2` Cerulean, white text | Negotiation stage, links, focus ring |
| `--alert` | `#EF476F` Raspberry, white text | Late, overdue, delete buttons, errors |
| `--lost` | `#8FA5AC` grey-blue | Lost stage |

Each color also has a light tint (about 14% on white) for chips and chart fills. Text contrast meets WCAG AA (4.5:1): Midnight on Sea Green, Marigold and Coral, and white on Cerulean, Raspberry and Midnight.

**Type:**
- Instrument Sans for headings and body. Page titles 24px semibold, panel titles 14px semibold, body 13px, labels 11 to 12px.
- JetBrains Mono for money, percentages, counts and dates in tables and on cards, with tabular figures so columns line up.
- Instrument Serif is kept for a tagline or a quote. The chosen look doesn't use it on these screens.

**Surfaces:**
- White panels with a 12px radius and no outline. A soft shadow appears only on cards being dragged and on dialogs.
- No one-sided borders. No line across the top of the page.
- No gradient fills. Charts use flat fills, plus at most a light fade under the revenue line.

**Layout:**
- A navigation rail 76px wide down the left:
  - It's filled Midnight, with Sea Mist icons and short labels under them: Dashboard, Orgs, Contacts, Deals, Pipeline.
  - The current section sits on a Sea Green tile with Midnight text.
  - A Sea Green "A" mark sits at the top.
- The content area starts with one row: the page title with the date or a short hint beside it, then the search box and the Add buttons. The panels follow below it, 14px apart.

**Components:**
- Buttons: primary is Sea Green with Midnight text, secondary is white with Midnight text, and destructive is Raspberry with white text. All are 36px tall with an 8px radius.
- Stage chips: the stage color as a tint with a solid dot and Midnight text.
- Status chips: Lead uses the Cerulean tint, Qualified Marigold and Customer Sea Green.
- Late: Raspberry text on a Raspberry tint, "Late", next to the date.
- Overdue follow-ups use the same style.
- Forms open in a dialog 520px wide, with labels above fields and errors under them in Raspberry.
- Empty states have one plain line and an Add button, such as "No deals yet."

**Tone:** Short labels in sentence case ("Add deal", "Expected close"). No exclamation marks. Money always shows the dollar sign.

### Screens

**Dashboard**
- Top row: "Dashboard" with today's date, a quick search, a "Log activity" button and an "Add deal" button. The quick search matches organization, contact and deal names, shows up to 8 results grouped by type, and picking one opens its page. "Log activity" opens the activity form with a picker for the contact or deal.
- Headline panel, full width, in two parts:
  - On the left, a Midnight block with white text:
    - the expected revenue from open deals, in large JetBrains Mono
    - "from $178,000 across 15 open deals" under it
    - three small figures: won this month, win rate over the last 90 days (won ÷ (won + lost), by close date), and deals running late, the last in a light Raspberry
  - On the right, the open pipeline by stage: one block per open stage, in its stage color with its name written on it, sized by value with 2px gaps. Under each block are the value and "4 deals · $9,300 exp.".
- A row of three panels:
  - Revenue won by month: a line chart over 12 months, with a Cerulean line and a light fill. The highest month is labelled.
  - Deals won by month: a bar chart over 12 months, with Midnight bars to match Won.
  - Sales funnel: centred bars that narrow from New to Won, each in its stage color with the stage name on it. On the right are the value that reached each stage and the share that came from the stage before (Concern 5).
- A row of two panels:
  - Follow-ups, in mockup A's layout:
    - Up to 10 that are overdue or due in the next 14 days, overdue first, then by date. A "Show all" link follows if there are more. The API returns at most 100.
    - Each row has a 20px checkbox at the start to mark it done, the description with its contact or deal as a link under it, and a label on the right: "Overdue by 3 days" in a Raspberry chip, or "Due in 5 days" in a grey chip.
    - Ticking the box marks the follow-up done, and the row leaves the list.
  - Recent activity: the latest 10 entries, logged and automatic, as compact rows. Each row has a type icon, the text, the linked record and a short date. Automatic entries are muted.
- All charts have tooltips with exact figures, and axes in JetBrains Mono.

**Lists**
- Organizations: name, industry, website, contacts, deals (all of them), open pipeline value.
- Contacts: name, organization, job title, email, phone, status. Status filter tabs: All, Lead, Qualified, Customer, each with a count.
- Deals: name, organization ("No organization" in muted text if none), main contact, stage chip, value, probability, close date (Late chip if late). A filter for Open, Won, Lost or All, defaulting to Open.
- Search matches any text column, ignoring case. Clicking a heading sorts, and clicking again reverses the order. The row actions (Edit, Delete) are in a "more" menu at the end of the row.

**Record pages**
- Two columns. On the left, a details panel with Edit and Delete, then the linked records: an organization lists its contacts and deals; a contact shows its organization and deals; a deal shows its organization and main contact. On the right, the timeline.
- The timeline has a "Log activity" form at the top: type toggle (Note, Call, Email), description, date (defaults to today) and an optional follow-up date.
- Each entry has a type icon, the description, the label of the contact or deal where needed, and the date. Follow-ups show their due date and a Done checkbox.
- Automatic entries are smaller, in muted text with a small system icon, and have no edit or delete menu.

**Pipeline**
- Six columns side by side, scrolling across if needed.
- The top row has the title with a short hint, a box to filter the cards, and an "Add deal" button.
- A summary strip shows the open value, the expected revenue, the number of open deals and the number running late, with a thin bar of the open value by stage.
- Each column heading is a block tinted in its stage color:
  - It shows a color square, the stage name, the count and a "+" to add a deal at that stage.
  - Under those are the total value and the expected revenue. Won shows "all time" in place of the expected revenue, and Lost shows the value only.
- Cards show:
  - the deal name, with its value on the right, written in full such as "$6,500" (R6.2)
  - the organization, and the main contact if there is one, on one line
  - the close date, or the Late chip, and a small bar for the probability of close
- The Won and Lost columns end with "Showing last 90 days · Show all".
- Dragging shows a placeholder where the card will land. On drop, the card moves at once and the totals update straight away (an optimistic update). If the server refuses, the card goes back and a message explains why.
- Dropping a Won or Lost card on an open column opens the reopen dialog (R3.4).
- Keyboard dragging is supported through dnd-kit's keyboard sensor.

### Sample data

`backend/seed.py` builds the data from a fixed random seed, with dates set relative to the UTC date when it runs, so the screens look current whenever it's run:

- 10 organizations across software, healthcare, logistics, retail, finance and manufacturing.
- 25 contacts across all three statuses, each with an email (and most with a phone).
- 30 deals from $2,000 to $20,000:
  - About 8 won and 5 lost, spread over the past 12 months.
  - The rest open at every stage, closing over the next 4 months.
  - 3 or 4 of them late.
  - Each with a stage history that matches its current stage.
- Over 70 activities over the past 12 months, including about 6 follow-ups due in the next 14 days and 4 overdue.
- It follows every rule in R2, and a test checks this.

`--large` generates the R8 sizes for performance checks.

### Testing

- **pytest:**
  - The rules: required fields, formats, duplicates with case and spaces.
  - Stage moves: probability, close date, the reopen rules, automatic entries, status upgrade and no downgrade.
  - The three delete cascades and their entries.
  - Timeline merging and labels.
  - Dashboard figures against hand-worked data.
  - Position renumbering.
  - "Today" taken from `X-Client-Date`, with the UTC fallback when it's missing.
  - The sample data following the rules.
  - Response times at the `--large` size.
- **Vitest:**
  - Formatting (money, dates, relative follow-up labels).
  - Late and overdue logic.
  - Form validation.
  - Pipeline total calculations after a move.
- **Playwright (installed Chrome):**
  - The dashboard loads with sample data.
  - Adding, searching, sorting, editing and deleting in each list, and checking it after a refresh.
  - The duplicate and required-field messages.
  - The contact status filter.
  - Dragging a card across and within columns, and checking it after a refresh.
  - The reopen dialog and its cancel.
  - Logging an activity and follow-up, and seeing it on the dashboard.
  - Winning a deal and seeing the contact become a customer.
  - Deleting an organization and seeing "No organization".
  - No console errors on any page.
