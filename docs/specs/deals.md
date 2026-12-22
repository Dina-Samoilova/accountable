# Deals

Potential sales, and what happens when their stage changes. The rules shared by every record (saving, lists, record pages, deleting) are in `records.md`, the board is in `pipeline.md`, and "today" (R3.7) is in `architecture.md`.

## Requirements

**R1.3 Deal:** a potential sale. Name (required), organization (required when saving the form), main contact (optional, and any contact is allowed, not only the organization's), stage (required: New, Qualified, Proposal, Negotiation, Won or Lost), value in whole US dollars (required, 0 or more), probability (0 to 100, whole percent), expected or actual close date (required while open), and its position in its column.

- R2.4 Values are whole dollars from $0 to $100,000,000. Probability is 0 to 100.

- R4.3 Deal: "Its 4 activities will be deleted."

- R5.4 Deals list (`/deals`) and deal page (`/deals/:id`).

### R3. Stage and status changes

- R3.1 Every stage change, by drag or from the deal form, writes an automatic entry on the deal, "Moved from Proposal to Negotiation", which also shows in recent activity.
- R3.2 The deal takes the new stage's usual probability: New 5%, Qualified 20%, Proposal 50%, Negotiation 70%, Won 100%, Lost 0%. A probability set by hand is kept until the stage changes.
- R3.3 Moving to Won or Lost sets the close date to today. The date can be edited afterwards, and it decides which month the dashboard counts the deal in.
- R3.4 Moving from Won or Lost to an open stage clears the close date and asks for a new expected close date, which must be today or later. On the pipeline that's a small dialog; cancelling puts the card back where it was and changes nothing. From the deal form the date is asked for in the same form.
- R3.5 Winning a deal whose main contact has the status Lead or Qualified makes them a Customer, and writes "Status changed from Lead to Customer (Acme website rebuild won)" on the contact. This also applies to a deal created directly as Won. Status is never lowered automatically, including when the deal is reopened.
- R3.6 A deal is late when it's open and its expected close date is before today.
- R3.8 Changing the stage from the deal form works the same as dragging: it writes the "Moved from" entry, sets the probability, sets or clears the close date, and puts the card at the top of its new column.
- R3.9 Moving a card on the pipeline doesn't count as editing the deal, so a deal with no organization can still be dragged. Only saving the deal form asks for an organization. It does show the person who moved it as the last to change the deal (R11.2 in `sign-in.md`).
- R3.10 Changing a deal's main contact moves the deal's activities to the new contact's timeline. Taking the main contact off removes them from any contact's timeline. Automatic status entries stay on the contact they were written for.

## List and form

- Deals: name, organization ("No organization" in muted text if none), main contact, stage chip, value, probability, close date (Late chip if late). A filter for Open, Won, Lost or All, defaulting to Open.
- The main contact picker in the deal form lists the chosen organization's contacts first.

## Data

**deals**
- `name`, `name_key` (lowercased and trimmed, for search)
- `organization_id` (nullable in the database, so an organization can be deleted), `contact_id` (main contact, nullable)
- `stage` (`new`, `qualified`, `proposal`, `negotiation`, `won`, `lost`)
- `value` (integer dollars), `probability` (integer)
- `close_date` (date; nullable in the database, but the API requires it while the deal is open)
- `position` (real, order within the column; lower is higher on the board)

## API

| Method and path | Purpose |
|---|---|
| `GET /api/deals` | All deals with organization and contact names, and a `late` flag |
| `POST`, `PATCH`, `DELETE /api/deals/{id}`, `GET .../delete-preview` | Add, edit (including stage), delete, counts |
| `GET /api/deals/{id}` | One deal |
