# Records: shared rules

What organizations, contacts and deals have in common: saving, lists, record pages and deleting. Who added and last changed a record is R11 in `sign-in.md`. What is particular to one of them is in its own file.

## R2. Rules for saving

- R2.1 Required fields as in R1. Errors show under the field, in plain words, such as "Add a name" or "Add an email or a phone number".
- R2.2 Emails need one `@` with text on both sides and a dot in the domain. Websites need a domain with a dot. A website without `http` gets `https://` added.
- R2.3 Two organizations can't have the same name, and two contacts can't have the same email. The comparison ignores capital letters and spaces at either end. A duplicate is refused with a message that names the existing record and links to it: "Acme Corp already exists." for organizations, "Jane Smith already uses this email." for contacts.
- R2.5 The backend checks every rule. The frontend checks the same rules first so the user sees errors before saving, but the backend's answer is final.
- R2.6 Out-of-range input is refused, never a server error. An id in a URL too large for the database is a 404. An id in a request body must be from 1 to 2^63-1 (422). `closed_days` is at most 36,500. An `X-Client-Date` outside 2000 to 2100 is treated as missing.

- R2.7 If two people edit the same record at the same time, the last save wins and there is no warning. If two people save the same new name or email at the same time, the second gets the duplicate message.

## R4. Deleting

Each delete opens a confirm dialog that names the record and says what happens to linked records, with counts:

What happens for each kind of record is R4.1 in `organizations.md`, R4.2 in `contacts.md`, R4.3 in `deals.md` and R4.4 in `activities.md`.

Each delete, with its linked changes, happens in one database transaction.

## R5. Screens

Every page needs a signed-in person (R10 in `sign-in.md`). Every list has a search box, columns you can sort by clicking their headings, an Add button, and Edit and Delete on each row. Clicking a row opens the record's page. Every change is kept: it's still there after a browser refresh and after a restart.

## Lists

- The list's own search box filters the rows of that list and matches any text column, ignoring case. Its placeholder says so ("Filter contacts"), to tell it apart from the search box in the top bar (`search.md`). Clicking a heading sorts, and clicking again reverses the order. The row actions (Edit, Delete) are in a "more" menu at the end of the row.

## Record pages

- Two columns. On the left, a details panel with Edit and Delete, ending with who added the record and who last changed it, then the linked records: an organization lists its contacts and deals; a contact shows its organization and deals; a deal shows its organization and main contact. On the right, the timeline.
- Moving from one record to another starts fresh: a half-typed activity or an open form is dropped, and never carries over to the next record.
