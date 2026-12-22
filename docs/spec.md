# Spec: Accountable

This spec describes Accountable as it stands today: what it does, how it behaves and how it is built. It is the first document to read. When the product changes, the change updates this file in the same branch, so it always matches the code. The stack is in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand`).

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What it is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials well. It should feel sharp, modern and professional.

Users and systems:
- One salesperson, using it on their own computer every day.
- No other systems are involved.

Not in the product yet: sign-in, user accounts or several users; a layout for phones; following the device's own dark mode setting; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Requirements

Numbering keeps requirements easy to refer to in change plans and tests.

### R1. Records

**R1.1 Organization:** a company we do business with. Name (required, unique), website, industry, notes. Industry is free text with suggestions from the values already used. An organization has many contacts and many deals.

**R1.2 Contact:** a person we deal with. Name (required), email, phone, job title, organization (optional), status (required: Lead, Qualified or Customer). Email or phone is required, and the form says "Add an email or a phone number" so the reason is clear. Email is unique when filled in. A lead is a contact with the Lead status, so there is no separate list of leads.

**R1.3 Deal:** a potential sale. Name (required), organization (required when saving the form), main contact (optional, and any contact is allowed, not only the organization's), stage (required: New, Qualified, Proposal, Negotiation, Won or Lost), value in whole US dollars (required, 0 or more), probability (0 to 100, whole percent), expected or actual close date (required while open), and its position in its column.

**R1.4 Activity:** something that happened, or needs to happen, with a contact or a deal: exactly one of the two, never both. Type (Note, Call or Email), description (required), date (required, a date with no time, and it may be in the future), follow-up date (optional) and done (only meaningful with a follow-up date; removing the follow-up date sets done back to false). An activity logged on a deal also shows on the timeline of the deal's current main contact, labelled with the deal's name.

**R1.5 Automatic entries:** stage changes, status changes caused by winning a deal (R3.5) and notes about deleted records. Editing a contact's status by hand writes no entry. Automatic entries show on timelines and in recent activity, look different from logged activities, and can't be edited, marked done or deleted.

### R2. Rules for saving

- R2.1 Required fields as in R1. Errors show under the field, in plain words, such as "Add a name" or "Add an email or a phone number".
- R2.2 Emails need one `@` with text on both sides and a dot in the domain. Websites need a domain with a dot. A website without `http` gets `https://` added.
- R2.3 Two organizations can't have the same name, and two contacts can't have the same email. The comparison ignores capital letters and spaces at either end. A duplicate is refused with a message that names the existing record and links to it: "Acme Corp already exists." for organizations, "Jane Smith already uses this email." for contacts.
- R2.4 Values are whole dollars from $0 to $100,000,000. Probability is 0 to 100.
- R2.5 The backend checks every rule. The frontend checks the same rules first so the user sees errors before saving, but the backend's answer is final.
- R2.6 Out-of-range input is refused, never a server error. An id in a URL too large for the database is a 404. An id in a request body must be from 1 to 2^63-1 (422). `closed_days` is at most 36,500. An `X-Client-Date` outside 2000 to 2100 is treated as missing.

### R3. Stage and status changes

- R3.1 Every stage change, by drag or from the deal form, writes an automatic entry on the deal, "Moved from Proposal to Negotiation", which also shows in recent activity.
- R3.2 The deal takes the new stage's usual probability: New 5%, Qualified 20%, Proposal 50%, Negotiation 70%, Won 100%, Lost 0%. A probability set by hand is kept until the stage changes.
- R3.3 Moving to Won or Lost sets the close date to today. The date can be edited afterwards, and it decides which month the dashboard counts the deal in.
- R3.4 Moving from Won or Lost to an open stage clears the close date and asks for a new expected close date, which must be today or later. On the pipeline that's a small dialog; cancelling puts the card back where it was and changes nothing. From the deal form the date is asked for in the same form.
- R3.5 Winning a deal whose main contact has the status Lead or Qualified makes them a Customer, and writes "Status changed from Lead to Customer (Acme website rebuild won)" on the contact. This also applies to a deal created directly as Won. Status is never lowered automatically, including when the deal is reopened.
- R3.6 A deal is late when it's open and its expected close date is before today.
- R3.7 "Today" is the date in the browser's time zone. The frontend sends it with each request in the `X-Client-Date` header (`2026-12-04`), and the backend uses it for everything that depends on today: close dates on Won or Lost, late deals, overdue follow-ups and the dashboard months. If the header is missing or invalid, the backend uses the UTC date. The backend runs in UTC and stores every timestamp in UTC.
- R3.8 Changing the stage from the deal form works the same as dragging: it writes the "Moved from" entry, sets the probability, sets or clears the close date, and puts the card at the top of its new column.
- R3.9 Moving a card on the pipeline doesn't count as editing the deal, so a deal with no organization can still be dragged. Only saving the deal form asks for an organization.
- R3.10 Changing a deal's main contact moves the deal's activities to the new contact's timeline. Taking the main contact off removes them from any contact's timeline. Automatic status entries stay on the contact they were written for.

### R4. Deleting

Each delete opens a confirm dialog that names the record and says what happens to linked records, with counts:

- R4.1 Organization: "Its 3 contacts and 5 deals will be kept with no organization." Each of those contacts and deals gets the automatic entry "Organization Acme Corp (deleted)". The deals show "No organization", and the next time one is edited the user has to pick an organization before saving.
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

Every list has a search box, columns you can sort by clicking their headings, an Add button, and Edit and Delete on each row. Clicking a row opens the record's page. Every change is kept: it's still there after a browser refresh and after a restart.

### R6. Formats

- R6.1 Dates are US style: "Dec 4, 2026". Month labels on charts: "Dec 2026" or "Dec" where space is short.
- R6.2 Money is in US dollars: "$12,500", no cents. Large totals on the dashboard may use "$1.2M" with the full figure in a tooltip.
- R6.3 Percent: "50%".
- R6.4 Relative follow-up labels on the dashboard: "Overdue by 3 days", "Due today", "Due in 5 days".

### R7. Running and data

- R7.1 `npm run dev` starts the backend and frontend and prints the address to open. It works on Mac, Linux and Windows (only Windows has been checked) and needs no internet after install.
- R7.2 The database is a SQLite file at `data/accountable.db`. A new or missing database is filled with the sample data on start.
- R7.3 `npm run seed` resets the database to the sample data. `npm run seed -- --large` fills it to the sizes in R8.
- R7.4 Fonts are installed as npm packages (Fontsource), so the app works offline.
- R7.5 There are no migrations. If a table changes, `npm run seed` rebuilds the database.

### R8. Performance

With about 1,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities:

- R8.1 Lists load in under 1 second, and search and sort respond in under 100 ms.
- R8.2 Record pages and timelines load in under 500 ms.
- R8.3 The dashboard loads in under 1 second.
- R8.4 Dragging on the pipeline stays smooth and the totals update at once.

### R9. Light and dark mode

- R9.1 The app has a light mode and a dark mode. Light is the default.
- R9.2 A toggle at the bottom of the navigation rail switches between them. The rail is on every page, so the toggle is too. It is a button with an icon (sun or moon) and an accessible name that says which mode it switches to ("Switch to dark mode").
- R9.3 The choice is kept in the browser (`localStorage`, key `accountable-theme`, value `light` or `dark`) and applied before the first paint, so a reload never flashes the wrong mode. It is per browser, not per user, and the backend knows nothing about it. A missing or unreadable value means light.
- R9.4 Everything follows the mode: pages, lists, panels, forms, dialogs, menus, tooltips, chips, charts, drag overlays and sonner messages.
- R9.5 Text meets WCAG AA (4.5:1) in both modes.
- R9.6 Light mode looks the same as it did before dark mode, apart from the toggle and two slightly darker brand colors (Cerulean and Raspberry), which R9.5 needs.

## Design

### Architecture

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

### Folders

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

Foreign keys: `ON DELETE SET NULL` for organization and main contact links, `CASCADE` for activities. The delete functions do these changes themselves so the automatic entries get written; the foreign keys are a safety net.

Indexes: every foreign key, `activities(date)`, `activities(follow_up_date, done)`, `deals(stage, position)`, `deals(close_date)`.

Positions use fractional values: a card dropped between two cards takes the midpoint. When the gap gets too small (below 1e-9), the column is renumbered 1, 2, 3 in one transaction. A new deal goes to the top of its column.

### API

JSON under `/api`. Every request from the frontend carries the `X-Client-Date` header (R3.7), added in one place in `frontend/src/api/`. Errors return `422` with `{"errors": {"field": "message"}}` for rule failures, `409` with the existing record's id and name for duplicates, `403` for changes to automatic entries, and `404` for missing records.

| Method and path | Purpose |
|---|---|
| `GET /api/health` | Health check |
| `GET /api/organizations` | All organizations with contact count, deal count (all deals) and open pipeline value |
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
| `GET /api/pipeline?closed_days=90` | Cards by stage, with each column's total, expected revenue and `hidden_count` (closed deals left off by `closed_days`). `closed_days=all` returns every closed deal |
| `GET /api/{organizations,contacts,deals}/{id}/timeline?cursor=` | Timeline, newest first, 50 entries a page |
| `POST /api/activities`, `PATCH`, `DELETE /api/activities/{id}` | Logged activities only; automatic entries return `403` |
| `PATCH /api/activities/{id}/done` | Mark a follow-up done or not done (422 without a follow-up date) |
| `GET /api/dashboard` | Every figure on the dashboard in one response |

The lists return every row with only the columns the table shows. Searching and sorting happen in the browser, which stays well within R8 at 5,000 rows. Timelines page on the server because they can grow long.

### Timeline rules

- A contact's timeline: activities on the contact, automatic entries on the contact, and activities and automatic entries on deals where they're the current main contact, each labelled with the deal's name.
- A deal's timeline: its activities and automatic entries.
- An organization's timeline: everything on its contacts and its deals, and on deals whose main contact is at the organization, each labelled with the contact or deal name. An entry that belongs to both (a deal activity whose main contact is at the organization) shows once, labelled with the deal.
- Order: date, then created time, then id, newest first. The paging cursor is that triple.

### Dashboard figures

All figures use today from R3.7.

- **Expected revenue:** the sum of value × probability ÷ 100 over open deals, rounded to whole dollars at the end.
- **Win rate:** won ÷ (won + lost) over deals closed in the 90 days up to today. Shows "No closed deals" when there are none.
- **Months:** the current month and the 11 before it, by close date, with empty months as 0. Used for revenue won and deals won.
- **Funnel:** covers deals created in the last 12 months. A deal reaches a stage if it is at that stage now, has been there before (going by its stage-change history), or is at a later open stage or Won. Won deals reach every stage. Lost deals count for the stages they reached before they were lost, and a Lost deal with no stage history is left out. A deal reopened from Won still counts as having reached Won, because every stage in its history counts.
- **Follow-ups:** activities that aren't done and have a follow-up date before today or within the next 14 days, sorted by date so overdue ones come first. The API returns at most 100 (`FOLLOW_UP_LIMIT`).
- **Recent activity:** the 10 newest entries by `created_at`, logged and automatic.

### Look and feel

Follows the brand skill. Light and dark mode, built for screens 1280px wide and up.

**Chosen look: mockup B, Midnight rail** (`docs/mockups/b-midnight-rail.html` and `.png`), with the follow-up checkboxes from mockup A. It was chosen for:
- its dark Midnight navigation rail
- its dense layout, which fits the whole dashboard on one screen
- the expected-revenue figure leading the page, next to the pipeline by stage
- pipeline column headings tinted in their stage color

Mockups A and C stay in `docs/mockups/` for reference only.

**Tokens** (in `frontend/src/styles/tokens.css`, as CSS variables). Light values are on `:root`. Dark values are set once, on `:root[data-theme="dark"]`, and components use only the tokens, so no component has its own dark overrides. Recharts colors read the same variables.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--page` | `#F0F4F5` | `#04232E` | Page background |
| `--panel` | `#FFFFFF` | `#0A2F3C` deep teal | Panels, cards, table, dialogs |
| `--ink` | `#073B4C` Midnight | `#CDD8DB` Sea Mist | Text, icons, Won |
| `--ink-muted` | Midnight at 72% (65% fails 4.5:1 contrast) | Sea Mist at 80% (72% fails 4.5:1 on the Marigold and grey-blue tints) | Labels, secondary text |
| `--line` | Midnight at 8% | Sea Mist at 8% | Table row dividers only |
| `--field-edge` | Midnight at 28% | Sea Mist at 28% | Form field and checkbox edges |
| `--mist` | `#CDD8DB` Sea Mist | same | Text and icons on `--deep` |
| `--midnight` | `#073B4C` | same | Text on Sea Green, Marigold, Coral and Sea Mist fills |
| `--white` | `#FFFFFF` | same | Text on Cerulean, Raspberry and `--deep` fills |
| `--raised` | same as `--panel` | Sea Mist at 9% over the panel | Dialogs, menus, pickers and dragged cards, so they stand out from the panel behind them |
| `--shadow-pop` | Midnight at 20%, 32px blur | black at 70% | Dialogs, menus, tooltips, dragged cards |
| `--scrim` | Midnight at 45% | black at 60% | Behind dialogs |
| `--ink-tint` | Midnight at 10% on the panel | Sea Mist at 10% on the panel | Neutral chip fill |
| `--row-hover` | Cerulean at 5% on the panel | same mix | Hovered table rows |
| `--menu-hover` | same as `--ink-tint` | the page color | Highlighted item in dropdowns, row menus and quick search results |
| `--selection` | Sea Green at 35% on the panel | same mix | Selected text background |
| `--rail-hover` | Sea Mist at 12% | same | Hovered rail items |
| `--plus-wash` | white at 70% | `#04232E` at 55% | Add button on pipeline columns |
| `--axis` | `#52727F` | `--ink-muted` | Chart axis labels |
| `--chart-cursor` | Midnight at 6% | Sea Mist at 10% | Hovered bar highlight |
| `--deep` | `#073B4C` Midnight | `#073B4C` Midnight | Navigation rail and the dashboard headline block, with Sea Mist and white text on them |
| `--primary` | `#06D6A0` Sea Green, Midnight text | same | Primary buttons, New stage |
| `--primary-text` | `#047A5B` darkened Sea Green | `#06D6A0` Sea Green, already above 4.5:1 | Sea Green used as text |
| `--secondary` | `#FFC145` Marigold, Midnight text | same | Qualified stage |
| `--secondary-text` | `#8A5D00` darkened Marigold | `#FFC145` Marigold, already above 4.5:1 | Marigold used as text |
| `--tertiary` | `#F78C6B` Coral, Midnight text | same | Proposal stage |
| `--info` | `#107FA4` Cerulean, darkened so white text passes 4.5:1 | same | Negotiation stage, chart line |
| `--info-text` | `#0D6F8F` | `#4CB8DC` | Links |
| `--focus-ring` | `--info` | `--info-text` | Focus outline |
| `--alert` | `#D23E62` Raspberry, darkened so white text passes 4.5:1 | same | Delete buttons, error edges |
| `--alert-on-deep` | `#FF9DB3` light Raspberry | same | The "late" figure on the Midnight headline block |
| `--alert-text` | `#B8264B` | `#FF7D9A` | Late, overdue, errors |
| `--lost` | `#8FA5AC` grey-blue | same | Lost stage |

Midnight is dark ink in light mode and would disappear on the dark page, so in dark mode `--ink` is Sea Mist and Won uses Sea Mist, with Midnight text on it. The rail and the headline block keep Midnight, which is lighter than the dark page and the dark panels.

Stage colors: the four open stages use Sea Green, Marigold, Coral and Cerulean in that order. Won uses `--ink` (Midnight in light mode, Sea Mist in dark mode) and Lost uses the muted grey-blue. Raspberry is kept for "late" and "overdue" only.

Each color also has a tint (about 14% of the color on the panel, so light on white and dark on teal) for chips and chart fills. Text contrast meets WCAG AA (4.5:1) in both modes: Midnight on Sea Green, Marigold and Coral, white on Cerulean, Raspberry and Midnight, and Midnight on Sea Mist (Won in dark mode). In dark mode, chip and label text uses `--ink` on the tint.

**Type:**
- Instrument Sans for headings and body. Page titles 24px semibold, panel titles 14px semibold, body 13px, labels 11 to 12px.
- JetBrains Mono for money, percentages, counts and dates in tables and on cards, with tabular figures so columns line up.
- Instrument Serif is installed for a tagline or a quote. No screen uses it today.

**Surfaces:**
- Panels (white in light mode, deep teal in dark mode) with a 12px radius and no outline. A soft shadow appears only on cards being dragged and on dialogs.
- No one-sided borders. No line across the top of the page.
- No gradient fills. Charts use flat fills, plus at most a light fade under the revenue line.

**Layout:**
- A navigation rail 76px wide down the left:
  - It's filled Midnight in both modes, with Sea Mist icons and short labels under them: Dashboard, Orgs, Contacts, Deals, Pipeline.
  - The current section sits on a Sea Green tile with Midnight text.
  - A Sea Green "A" mark sits at the top.
  - The light and dark mode toggle (R9) sits at the bottom, styled like the other rail items, with a sun or moon icon and the label "Light" or "Dark" for the mode it switches to.
- The content area starts with one row: the page title with the date or a short hint beside it, then the search box and the Add buttons. The panels follow below it, 14px apart.

**Components:**
- Buttons: primary is Sea Green with Midnight text, secondary is the panel color with `--ink` text (white with Midnight text in light mode), and destructive is Raspberry with white text. All are 36px tall with an 8px radius.
- Stage chips: the stage color as a tint with a solid dot and Midnight text.
- Status chips: Lead uses the Cerulean tint, Qualified Marigold and Customer Sea Green.
- Late: Raspberry text on a Raspberry tint, "Late", next to the date. Overdue follow-ups use the same style.
- Forms open in a dialog 520px wide, with labels above fields and errors under them in Raspberry.
- All dropdowns in forms look the same: rounded list, tinted highlight on hover, and a checkmark on the chosen option. Long lists of records (Organization, Main contact, Contact, Deal) have a search box; short fixed lists (Log on a, Status, Stage) do not. Industry is a text box with the same list of suggestions under it.
- Date fields can be typed in. Their calendar button opens the app's own calendar (not the browser's), with Clear and Today. The chosen day is Sea Green, and days before the earliest allowed date can't be picked.
- Empty states have one plain line and an Add button, such as "No deals yet."

**Tone:** Short labels in sentence case ("Add deal", "Expected close"). No exclamation marks. Money always shows the dollar sign.

### Screens

**Dashboard**
- Top row: "Dashboard" with today's date, a quick search, a "Log activity" button and an "Add deal" button. The quick search matches organization, contact and deal names, shows up to 8 results grouped by type, and picking one opens its page. Its lists load on first use. "Log activity" opens the activity form with a picker for the contact or deal.
- Headline panel, full width, in two parts:
  - On the left, a Midnight block (`--deep`) with white text, the same in both modes:
    - the expected revenue from open deals, in large JetBrains Mono
    - "from $178,000 across 15 open deals" under it
    - three small figures: won this month, win rate over the last 90 days, and deals running late, the last in a light Raspberry
  - On the right, the open pipeline by stage: one block per open stage, in its stage color with its name written on it, sized by value with 2px gaps. Under each block are the value and "4 deals · $9,300 exp.".
- A row of three panels:
  - Revenue won by month: a line chart over 12 months, with a Cerulean line and a light fill. The highest month is labelled.
  - Deals won by month: a bar chart over 12 months, with `--ink` bars to match Won (Midnight in light mode, Sea Mist in dark mode).
  - Sales funnel: centred bars that narrow from New to Won, each in its stage color with the stage name on it. On the right are the value that reached each stage and the share that came from the stage before.
- A row of two panels:
  - Follow-ups:
    - Up to 10 that are overdue or due in the next 14 days, overdue first, then by date. A "Show all" link expands the panel in place if there are more.
    - Each row has a 20px checkbox at the start to mark it done, the description with its contact or deal as a link under it, and a label on the right: "Overdue by 3 days" in a Raspberry chip, or "Due in 5 days" in a grey chip.
    - Ticking the box marks the follow-up done, and the row leaves the list.
  - Recent activity: the latest 10 entries as compact rows. Each row has a type icon, the text, the linked record and a short date. Automatic entries are muted.
- All charts have tooltips with exact figures, and axes in JetBrains Mono. Stage names are written on blocks and funnel bars, because Coral and Marigold are close for some color vision.

**Lists**
- Organizations: name, industry, website, contacts, deals (all of them), open pipeline value.
- Contacts: name, organization, job title, email, phone, status. Status filter tabs: All, Lead, Qualified, Customer, each with a count.
- Deals: name, organization ("No organization" in muted text if none), main contact, stage chip, value, probability, close date (Late chip if late). A filter for Open, Won, Lost or All, defaulting to Open.
- Search matches any text column, ignoring case. Clicking a heading sorts, and clicking again reverses the order. The row actions (Edit, Delete) are in a "more" menu at the end of the row.
- The main contact picker in the deal form lists the chosen organization's contacts first.

**Record pages**
- Two columns. On the left, a details panel with Edit and Delete, then the linked records: an organization lists its contacts and deals; a contact shows its organization and deals; a deal shows its organization and main contact. On the right, the timeline.
- The timeline has a "Log activity" form at the top: type toggle (Note, Call, Email), description, date (defaults to today) and an optional follow-up date. A "Load more" button shows the next 50 entries.
- Each entry has a type icon, the description, the label of the contact or deal where needed, and the date. Follow-ups show their due date and a Done checkbox. Logged entries have an edit and delete menu.
- Automatic entries are smaller, in muted text with a small system icon, and have no menu.

**Pipeline**
- Six columns side by side, scrolling across if needed. A card can be dropped anywhere in a column and stays where it was dropped. Dragging a card to Won or Lost closes the deal.
- The top row has the title with a short hint, a box to filter the cards, and an "Add deal" button.
- A summary strip shows the open value, the expected revenue, the number of open deals and the number running late (Won and Lost left out), with a thin bar of the open value by stage.
- Each column heading is a block tinted in its stage color:
  - It shows a color square, the stage name, the count and a "+" to add a deal at that stage.
  - Under those are the total value and the expected revenue. Won shows "all time" in place of the expected revenue, and Lost shows the value only.
- Cards show:
  - the deal name, with its value on the right, written in full such as "$6,500"
  - the organization, and the main contact if there is one, on one line
  - the close date, or the Late chip, and a small bar for the probability of close
- Each column draws 25 cards, then offers "Show N more", because a column of over a hundred cards makes picking a card up pause.
- The Won and Lost columns show deals closed in the last 90 days and end with "Showing last 90 days · Show all". "Show all" switches both columns together, because the board has one `closed_days` setting. The column totals still count every Won or Lost deal.
- Dragging shows a placeholder where the card will land. On drop, the card moves at once and the totals update straight away (an optimistic update; expected revenue can be off by $1 until the server answers). If the server refuses, the card goes back and a message explains why.
- Dropping a Won or Lost card on an open column opens the reopen dialog (R3.4). That move is never applied before the server answers.
- Keyboard dragging is supported through dnd-kit's keyboard sensor.

### Sample data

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

### Testing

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
