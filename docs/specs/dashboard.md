# Dashboard

The landing page and how its figures are worked out.

## Requirements

- R5.1 Dashboard (landing page, `/`).

## Dashboard figures

All figures use today from R3.7.

- **Expected revenue:** the sum of value × probability ÷ 100 over open deals, rounded to whole dollars at the end.
- **Win rate:** won ÷ (won + lost) over deals closed in the 90 days up to today. Shows "No closed deals" when there are none.
- **Months:** the current month and the 11 before it, by close date, with empty months as 0. Used for revenue won and deals won.
- **Funnel:** covers deals created in the last 12 months. A deal reaches a stage if it is at that stage now, has been there before (going by its stage-change history), or is at a later open stage or Won. Won deals reach every stage. Lost deals count for the stages they reached before they were lost, and a Lost deal with no stage history is left out. A deal reopened from Won still counts as having reached Won, because every stage in its history counts.
- **Follow-ups:** activities that aren't done and have a follow-up date before today or within the next 14 days, sorted by date so overdue ones come first. The API returns at most 100 (`FOLLOW_UP_LIMIT`).
- **Recent activity:** the 10 newest entries by `created_at`, logged and automatic.

## Screen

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

## API

| Method and path | Purpose |
|---|---|
| `GET /api/dashboard` | Every figure on the dashboard in one response |
