# Sign-in and people

Who can use Accountable, how they sign in, the user menu, and how each record shows who added it. The settings and the Supabase project are in `architecture.md`.

## R10. Sign-in

- R10.1 Everyone signs in with an email and password, through Supabase Auth. Signed out, every address shows the sign-in screen, and after signing in the person lands on the page they asked for.
- R10.2 There is no sign-up page and no password reset. People are added, given a new password and removed in Supabase's dashboard. Sign-ups are turned off in the Supabase project, because the publishable key is public and would otherwise let anyone create an account.
- R10.3 The session is kept in the browser, so a reload or a restart of the browser keeps the person signed in. It renews itself while the app is in use.
- R10.4 Every API route needs a signed-in person, except `GET /api/health` and `GET /api/config`, which hold no business data. Without a valid token the API answers `401` and does nothing. The one exception is a body that isn't valid JSON: it gets a `422`, because the body is read before the token is checked. Nothing is read from or written to the database then either.
- R10.5 The backend takes the person from the token, never from the request's body, address or other headers.
- R10.6 If the API answers `401` while someone is working, the app shows the sign-in screen with "Your session has ended. Sign in again."
- R10.7 Signing out ends the session in this browser only, clears the records held in memory and shows the sign-in screen.
- R10.8 Everyone who can sign in sees everything and can do everything. There are no roles.
- R10.9 Someone removed in Supabase's dashboard can't sign in or renew a session. A token they already hold works until it expires, up to an hour with Supabase's default setting.

## R11. Who added and changed a record

- R11.1 Each organization, contact, deal and activity records who added it and who last changed it.
- R11.2 "Last changed" moves whenever the record's `updated_at` does. That covers saving a form, moving a card to another stage on the pipeline, marking a follow-up done, and changes the app makes as a result of someone's action, such as winning a deal making its contact a Customer. Reordering cards within a column changes neither.
- R11.3 An automatic entry shows the person whose action caused it.
- R11.4 The sample data shows "Sample data" as who added it and who last changed it. Once someone edits a sample record, it shows them as the last to change it, and still "Sample data" as who added it.
- R11.5 Names come from the email address. The part before the `@` is split at dots, hyphens and underscores, and each word gets a capital letter. The initials are the first letters of the first and last words, or one letter when there is one word.

| Email | Name | Initials |
|---|---|---|
| `jane.smith@acme.com` | Jane Smith | JS |
| `jane@acme.com` | Jane | J |

- R11.6 Hovering over a person's name shows their email address, because two people can have the same name.

## Sign-in screen

- A panel 380px wide in the middle of the page background, with the Sea Green "A" mark and "Accountable" above the fields. There is no rail and no top bar.
- Email, Password and a primary "Sign in" button. Enter submits. The button is disabled while the request runs.
- Under the button, in muted text: "Need an account? Ask the person who looks after Accountable."
- Messages, in the same style as other form errors:
  - an empty field: "Add your email" or "Add your password"
  - a refused sign-in: "That email and password don't match." It never says which one is wrong
  - Supabase can't be reached: "Can't reach the sign-in service. Check your internet connection and try again."
- It follows the saved theme (R9 in `look-and-feel.md`).

## User menu

- A round button with the person's initials at the right of the top bar, on every page. Its accessible name is "Account menu for Jane Smith".
- The menu shows, from the top: the name and email address, the theme choice (Light, Dark, System, with a checkmark on the current one), and "Sign out".
- It is a Radix dropdown like the others, so it works from the keyboard.

## Where names show

- **Record pages:** the last two lines of the details panel are "Added by" and "Last changed by", each with the name and the date, such as "Jane Smith, Dec 4, 2026".
- **Timelines:** each entry shows who added it next to the date. If someone else changed it last, it also says "changed by Sam Lee".
- **Recent activity on the dashboard:** each row shows who added the entry.
- The lists don't have a column for it.

## Data

Organizations, contacts, deals and activities each have:
- `created_by`, `updated_by` (the person's email address from the token; null for sample data)

There is no table of people. The email is kept on the record, so the name still shows after someone is removed. If a person's email changes in Supabase, records from before the change keep the old one.

## Checking the token

The browser sends the token in the `Authorization: Bearer` header, added in the same place as `X-Client-Date`. On every request the backend checks its signature against the Supabase project's public signing keys, its issuer, its audience (`authenticated`) and its expiry, and that it carries an email. This lives in `backend/core/auth.py`.

- The project uses asymmetric signing keys. The backend needs no secret key.
- The public keys are fetched from Supabase and kept for up to 10 minutes, so most requests don't wait for Supabase.
- If the keys can't be fetched, the API answers `503` and lets nobody in.

## API

| Method and path | Purpose |
|---|---|
| `GET /api/config` | The Supabase address and publishable key, for the sign-in screen. Open to everyone |
| `GET /api/me` | The signed-in person's name, initials and email |

Records and activities carry `created_by` and `updated_by`, each as `{name, email}`, with a null `email` for sample data. The backend works out the names in one place, so the frontend has no rule of its own.
