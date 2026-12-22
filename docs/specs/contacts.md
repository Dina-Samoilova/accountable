# Contacts

The people we deal with, including leads. The rules shared by every record (saving, lists, record pages, deleting) are in `records.md`, the contact timeline is in `activities.md`, and winning a deal changing a contact's status is R3.5 in `deals.md`.

## Requirements

**R1.2 Contact:** a person we deal with. Name (required), email, phone, job title, organization (optional), status (required: Lead, Qualified or Customer). Email or phone is required, and the form says "Add an email or a phone number" so the reason is clear. Email is unique when filled in. A lead is a contact with the Lead status, so there is no separate list of leads.

- R4.2 Contact: "The 2 deals where Jane Smith is main contact will be kept with no main contact. Jane Smith's 6 activities will be deleted." Each of those deals gets "Main contact Jane Smith, CFO (deleted)" (job title left out if there isn't one).

- R5.3 Contacts list (`/contacts`, with a status filter) and contact page (`/contacts/:id`).

## List

- Contacts: name, organization, job title, email, phone, status. Status filter tabs: All, Lead, Qualified, Customer, each with a count.

## Data

**contacts**
- `name`, `name_key` (lowercased and trimmed, for search)
- `email`, `email_key` (unique index, null when no email)
- `phone`, `job_title`
- `organization_id` (null when none or deleted)
- `status` (`lead`, `qualified`, `customer`)

## API

| Method and path | Purpose |
|---|---|
| `GET /api/contacts?status=lead` | All contacts with organization name |
| `POST`, `PATCH`, `DELETE /api/contacts/{id}`, `GET .../delete-preview` | Add, edit, delete, counts |
| `GET /api/contacts/{id}` | One contact with organization and deals |
