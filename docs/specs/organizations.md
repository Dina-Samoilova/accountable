# Organizations

The companies we do business with. The rules shared by every record (saving, lists, record pages, deleting) are in `records.md`, and the organization timeline is in `activities.md`.

## Requirements

**R1.1 Organization:** a company we do business with. Name (required, unique), website, industry, notes. Industry is free text with suggestions from the values already used. An organization has many contacts and many deals.

- R4.1 Organization: "Its 3 contacts and 5 deals will be kept with no organization." Each of those contacts and deals gets the automatic entry "Organization Acme Corp (deleted)". The deals show "No organization", and the next time one is edited the user has to pick an organization before saving.

- R5.2 Organizations list (`/organizations`) and organization page (`/organizations/:id`).

## List

- Organizations: name, industry, website, contacts, deals (all of them), open pipeline value.

## Data

**organizations**
- `name`, `name_key` (lowercased and trimmed, unique index, also used by search)
- `website`, `industry`, `notes`

## API

| Method and path | Purpose |
|---|---|
| `GET /api/organizations` | All organizations with contact count, deal count (all deals) and open pipeline value |
| `POST /api/organizations`, `PATCH /api/organizations/{id}`, `DELETE ...` | Add, edit, delete |
| `GET /api/organizations/{id}` | One organization with its contacts and deals |
| `GET /api/organizations/{id}/delete-preview` | Counts for the confirm dialog |
