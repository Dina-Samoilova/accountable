# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.

## Decisions

- The toggle sits at the bottom of the navigation rail, which is on every page.
- The choice is stored in the browser (localStorage) and applied before the page paints, so there is no flash of the wrong mode. No backend change.
- In dark mode the Midnight uses swap to light values: text turns light, Won becomes a light tone, and the rail and the dashboard headline block become a surface slightly lighter than the dark page. Panels are a deep teal (`#0A2F3C`) from the same family as the page and the rail, not black, so the dark look matches the brand colors. The plan picks the exact values and checks their contrast.
