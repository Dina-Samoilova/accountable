# Pipeline

The board of deals by stage. What a stage change does to a deal is R3 in `deals.md`, and the stage colors are in `look-and-feel.md`.

## Requirements

- R5.5 Pipeline (`/pipeline`).

## Screen

- Six columns side by side, scrolling across if needed. A card can be dropped anywhere in a column and stays where it was dropped. Dragging a card to Won or Lost closes the deal.
- The top row has the title with a short hint, a box to filter the cards ("Filter deals"), and an "Add deal" button.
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

## Card positions

Positions use fractional values: a card dropped between two cards takes the midpoint. When the gap gets too small (below 1e-9), the column is renumbered 1, 2, 3 in one transaction. A new deal goes to the top of its column.

## API

| Method and path | Purpose |
|---|---|
| `POST /api/deals/{id}/move` | `{stage, before_id, after_id, close_date?}`: change stage and place in one call |
| `GET /api/pipeline?closed_days=90` | Cards by stage, with each column's total, expected revenue and `hidden_count` (closed deals left off by `closed_days`). `closed_days=all` returns every closed deal |
