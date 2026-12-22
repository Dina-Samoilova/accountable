# Spec: Accountable

This spec describes Accountable as it stands today: what it does, how it behaves and how it is built. This file is the summary and the index, and the first document to read. The detail is in one file per area in `docs/specs/`. When the product changes, the change updates the files it affects in the same branch, so the spec always matches the code. The stack is in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand`).

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What it is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM that a small team shares on the web. Think of it as a private Salesforce that does the everyday CRM essentials well. It should feel sharp, modern and professional.

Users and systems:
- A small sales team, using it in the browser every day. Everyone signs in, works on the same records and can do everything.
- Supabase holds the data and the sign-in accounts.
- Render hosts the app.

Not in the product yet: roles and permissions; a sign-up page, password reset, magic links or signing in with Google; live updates when someone else changes a record; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Summary

- **Sign-in:** an email and password for each person, added in Supabase's dashboard. A menu under the person's initials holds the theme (light, dark or system) and signing out.
- **Records:** organizations, contacts and deals. An organization has many contacts and deals, and a deal can have a main contact. Each has a searchable, sortable list and a page of its own, and shows who added it and who last changed it.
- **Search:** a box in the top bar of every page finds any organization, contact or deal by name.
- **Activities:** notes, calls and emails logged on a contact or a deal, with optional follow-ups. The app also writes automatic entries, such as stage changes. Both show on timelines.
- **Pipeline:** a board of deals in six stages, from New to Won or Lost, where dragging a card changes its stage.
- **Dashboard:** the landing page, with expected revenue, wins, the funnel, follow-ups and recent activity.
- **How it is built:** a React frontend and a FastAPI backend, served as one web service on Render, with the data in Postgres on Supabase. It also runs on your own computer against the same database. The tests use SQLite.

## Index

Read the files for the areas you are working on.

| File | Covers | Screens |
|---|---|---|
| [`sign-in.md`](specs/sign-in.md) | Sign-in, the user menu, who added and changed each record, names and initials, checking the token | The sign-in screen, and the menu on every screen |
| [`search.md`](specs/search.md) | The search box in the top bar and its route | Every screen |
| [`organizations.md`](specs/organizations.md) | Organization fields, list, delete, table and routes | `/organizations`, `/organizations/:id` |
| [`contacts.md`](specs/contacts.md) | Contact fields and status, list, delete, table and routes | `/contacts`, `/contacts/:id` |
| [`deals.md`](specs/deals.md) | Deal fields, stage and status changes, list and form, delete, table and routes | `/deals`, `/deals/:id` |
| [`pipeline.md`](specs/pipeline.md) | The board, dragging, card positions and routes | `/pipeline` |
| [`activities.md`](specs/activities.md) | Logged activities, follow-ups, automatic entries, timelines, table and routes | On every record page |
| [`dashboard.md`](specs/dashboard.md) | Dashboard figures, panels and route | `/` |
| [`records.md`](specs/records.md) | Rules shared by organizations, contacts and deals: saving, lists, record pages, deleting | |
| [`look-and-feel.md`](specs/look-and-feel.md) | Color tokens, type, layout, components, tone, formats, light and dark mode | Every screen |
| [`architecture.md`](specs/architecture.md) | Stack, settings, scripts, folders, running, the database and migrations, Supabase and Render, shared API rules, "today", performance | |
| [`testing.md`](specs/testing.md) | Sample data and what the tests cover | |

## Requirements

Numbering keeps requirements easy to refer to in change plans and tests.

| Requirement | File |
|---|---|
| R1.1 Organization | `organizations.md` |
| R1.2 Contact | `contacts.md` |
| R1.3 Deal | `deals.md` |
| R1.4 Activity, R1.5 Automatic entries | `activities.md` |
| R2 Rules for saving | `records.md`, with R2.4 (value and probability) in `deals.md` |
| R3 Stage and status changes | `deals.md`, with R3.7 ("today") in `architecture.md` |
| R4 Deleting | `records.md`, with R4.1 in `organizations.md`, R4.2 in `contacts.md`, R4.3 in `deals.md` and R4.4 in `activities.md` |
| R5 Screens | `records.md`, with R5.1 in `dashboard.md`, R5.2 in `organizations.md`, R5.3 in `contacts.md`, R5.4 in `deals.md` and R5.5 in `pipeline.md` |
| R6 Formats, R9 Light and dark mode | `look-and-feel.md` |
| R7 Running and data, R8 Performance | `architecture.md` |
| R10 Sign-in, R11 Who added and changed a record | `sign-in.md` |
| R12 Search | `search.md` |
