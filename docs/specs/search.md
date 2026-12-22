# Search

The search box in the top bar, which finds any organization, contact or deal by name. The search box on each list, which filters that list, is in `records.md`.

## R12. Search

- R12.1 The box is in the top bar on every page. It replaces the quick search that was on the dashboard.
- R12.2 It matches any part of the name of an organization, a contact or a deal, in any case. With several words, each has to appear somewhere in the name, in any order.
- R12.3 Results are grouped as Organizations, Contacts and Deals, with up to 5 in each group, so one kind of record never crowds out another. Names that start with the search text come first, then the rest, each in alphabetical order. An accented letter sorts with its plain letter, so "Émile" comes between "Dan" and "Frank".
- R12.4 It gives the same results on SQLite and Postgres, including for accented letters: "émile" finds "Émile".
- R12.5 `%` and `_` are searched for as ordinary characters.

## Behavior

- The placeholder is "Find an organization, contact or deal".
- Results appear under the box as the person types, after a pause of 200 ms. An answer to an earlier search never replaces a later one.
- Each result shows the name and, in muted text, the industry (organizations) or the organization (contacts and deals).
- Picking one opens its page and clears the box. The arrow keys move through the results, Enter opens one and Escape closes the list.
- No results: "Nothing matches." If the search fails: "Search isn't working. Try again."

## Data

`contacts` and `deals` have a `name_key` like the one on `organizations`: the name trimmed and lowercased by the app when it is saved. Search compares against it, because SQLite only lowercases the letters A to Z by itself. It is not unique on contacts and deals.

## API

| Method and path | Purpose |
|---|---|
| `GET /api/search?q=` | Matches as `{organizations, contacts, deals}`, each with `id`, `name` and `detail`. An empty `q` returns three empty lists. `q` is at most 100 characters (422) |
