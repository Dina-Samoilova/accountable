# Activities and timelines

Logged notes, calls and emails, their follow-ups, the entries the app writes itself, and the timelines that show them.

## Requirements

**R1.4 Activity:** something that happened, or needs to happen, with a contact or a deal: exactly one of the two, never both. Type (Note, Call or Email), description (required), date (required, a date with no time, and it may be in the future), follow-up date (optional) and done (only meaningful with a follow-up date; removing the follow-up date sets done back to false). An activity logged on a deal also shows on the timeline of the deal's current main contact, labelled with the deal's name.

**R1.5 Automatic entries:** stage changes, status changes caused by winning a deal (R3.5) and notes about deleted records. Editing a contact's status by hand writes no entry. Automatic entries show on timelines and in recent activity, look different from logged activities, and can't be edited, marked done or deleted. Each shows the person whose action caused it (R11.3 in `sign-in.md`).

- R4.4 Activity: a plain confirm. Automatic entries have no delete.

## Timeline rules

- A contact's timeline: activities on the contact, automatic entries on the contact, and activities and automatic entries on deals where they're the current main contact, each labelled with the deal's name.
- A deal's timeline: its activities and automatic entries.
- An organization's timeline: everything on its contacts and its deals, and on deals whose main contact is at the organization, each labelled with the contact or deal name. An entry that belongs to both (a deal activity whose main contact is at the organization) shows once, labelled with the deal.
- Order: date, then created time, then id, newest first. The paging cursor is that triple.

## Timeline on a record page

- The timeline has a "Log activity" form at the top: type toggle (Note, Call, Email), description, date (defaults to today) and an optional follow-up date. A "Load more" button shows the next 50 entries.
- Each entry has a type icon, the description, the label of the contact or deal where needed, the date, and who added it. If someone else changed it last, it says that too ("changed by Sam Lee"). Follow-ups show their due date and a Done checkbox. Logged entries have an edit and delete menu, and anyone can use it, not only the person who added the entry.
- Automatic entries are smaller, in muted text with a small system icon, and have no menu.

## Data

**activities**, one table for logged activities and automatic entries:
- `kind` (`note`, `call`, `email`, `stage_change`, `status_change`, `deleted_link`)
- `contact_id` or `deal_id`, exactly one set (a check constraint)
- `description`, `date`
- `follow_up_date`, `done`
- `from_value`, `to_value` (for stage and status changes, so the funnel and history can read them)
- `is_automatic` (true for the last three kinds)

## API

| Method and path | Purpose |
|---|---|
| `GET /api/{organizations,contacts,deals}/{id}/timeline?cursor=` | Timeline, newest first, 50 entries a page |
| `POST /api/activities`, `PATCH`, `DELETE /api/activities/{id}` | Logged activities only; automatic entries return `403` |
| `PATCH /api/activities/{id}/done` | Mark a follow-up done or not done (422 without a follow-up date) |
