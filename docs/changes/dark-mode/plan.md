# Plan: dark mode

This plan delivers `docs/changes/dark-mode/intent.md`. The product as it will be is in `docs/spec.md` (R9 and Look and feel). No new dependencies. The one backend change is a small seed fix (see below).

## What I found in the code

These findings shape the plan.

- `frontend/src/styles/tokens.css` already holds the light tokens, but colors also appear outside it:
  - `charts.tsx` has hex and rgba values for the line, bars, grid, axis, cursor and dots.
  - `stages.ts` has hex values for each stage's solid and text colors.
  - Several CSS modules use `#fff` or `rgba(...)` for text on colored fills, the dialog overlay, the pipeline column wash and cards.
  - `DataTable.module.css` and `global.css` use `color-mix(..., white)`.
  - The tint tokens in `tokens.css` mix with `white`.
- `--ink` is used as a background in the rail, the dashboard headline block, the active tab, the activity type icon and the dashboard tooltips. In dark mode `--ink` becomes Sea Mist, so those backgrounds must move to the new `--deep` token first. Otherwise they would turn light.
- `tokens.css` has tokens the spec table doesn't list (`--mist`, `--field-edge`, `--info-text`, `--alert-text`, `--shadow-pop`). The spec table needs those rows.
- Sonner's `Toaster` in `main.tsx` has no styling of its own, so it needs to read the tokens.

## Files that change

### New

| File | Purpose |
|---|---|
| `frontend/src/lib/theme.ts` | `readTheme()`, `saveTheme()`, `applyTheme()`: pure functions over `localStorage` and `document.documentElement`. A missing or invalid stored value gives `light`. Shared code, so it imports nothing from `crm/`. |
| `frontend/src/lib/theme.test.ts` | Unit tests for the above |
| `frontend/src/app/ThemeToggle.tsx`, `ThemeToggle.module.css` | The rail button (sun or moon icon, label, accessible name) |
| `frontend/src/app/ThemeToggle.test.tsx` | Unit tests for the toggle |
| `frontend/src/styles/contrast.test.ts` | Reads `tokens.css` and checks every text and surface pairing at 4.5:1 in both modes |
| `e2e/theme.spec.ts` | End-to-end test of the toggle and the saved choice |
| `docs/changes/dark-mode/*.png` | Screenshots: dashboard and pipeline, light and dark (four files) |

### Changed

| File | Change |
|---|---|
| `frontend/index.html` | A short inline script before the app loads: reads `accountable-theme` and sets `data-theme` on `<html>`, so the first paint is already right. It mirrors `readTheme()`. A comment says why it exists. |
| `frontend/src/styles/tokens.css` | Add `--deep`, and the dark values on `:root[data-theme="dark"]`. Tints mix with `var(--panel)` instead of `white`, which gives the same light-mode result. Add tokens for the colors now hard-coded elsewhere (text on colored fills, overlay, chart grid and axis, hover wash). `--shadow-pop` gets a dark value. |
| `frontend/src/styles/global.css` | Replace the `color-mix(..., white)` selection color with a token. Add `color-scheme` per mode so native controls and scrollbars follow. |
| `frontend/src/app/Rail.tsx`, `Rail.module.css` | Rail background uses `--deep`. Place `ThemeToggle` at the bottom. |
| `frontend/src/app/main.tsx` | Toaster colors from tokens |
| `frontend/src/components/Button.module.css`, `Tabs.module.css`, `Dialog.module.css`, `DataTable.module.css`, `fields/fields.module.css` | Swap hard-coded colors for tokens. Active tab uses `--deep`. |
| `frontend/src/crm/dashboard/dashboard.module.css`, `charts.tsx`, `HeadlinePanel.tsx` (if it names colors) | Headline block and tooltips use `--deep`. Charts take their colors from CSS variables, with no hex left in `charts.tsx`. |
| `frontend/src/crm/deals/stages.ts` | Stage solid and text colors come from tokens, not hex. Won's text color flips with the mode. |
| `frontend/src/crm/pipeline/pipeline.module.css`, `crm/activities/activities.module.css`, `crm/recordPage.module.css` | Hard-coded colors replaced with tokens. Activity icon background uses `--deep`. |
| `frontend/src/crm/deals/stages.ts` consumers (`StageChip`, `Card`, `Column`, `Funnel`, `PipelineBlocks`) | Only if they read the hex values directly. Checked in phase 1. |
| `docs/spec.md` | Add the tokens the table is missing (see above). Adjust any wording that turns out wrong after the build. |
| `docs/STATUS.md` | Record what was done and how it was checked |

The only backend change is a fix found during review: `backend/seed.py` caps seeded timestamps at the current time, because today's sample activities were stamped later than the real clock and made two existing e2e tests fail before late afternoon. It has a pytest and a sentence in the spec's Sample data section. `docs/spec.md` R9 is already written.

## Order of work

Each phase ends with `npm run check:quick` passing. The first phases must leave light mode looking exactly as it does today.

### Phase 1: baseline and tokens only (no visible change)

1. Run the app with the sample data and save light screenshots of the dashboard and the pipeline. These are the "before" images and become two of the four deliverables.
2. Move every hard-coded color listed above into `tokens.css` as light-mode tokens. Add `--deep` (Midnight) and point the rail, headline block, active tab, activity icon and dashboard tooltips at it. Change the tints to mix with `--panel`.
3. Check that the same two screens match the baseline. Compare screenshots with the same viewport (1440×900) and the same seeded data.

### Phase 2: dark values

1. Add the `:root[data-theme="dark"]` block with the values from the spec table: `--page #04232E`, `--panel #0A2F3C` (deep teal), `--ink` Sea Mist, muted and line at Sea Mist 72% and 8%, `--deep` unchanged.
2. Choose the lightened `--primary-text`, `--secondary-text`, `--info-text`, `--alert-text` and the link and focus-ring color so each passes 4.5:1 on both `#0A2F3C` and `#04232E`. Work out the ratios first, then pick the values.
3. Won uses Sea Mist with Midnight text. Set the dark tint, shadow and overlay values.
4. Add `contrast.test.ts` in this phase, so the values are checked as they are chosen.

### Phase 3: the toggle and the saved choice

1. `theme.ts` and its tests.
2. The inline script in `index.html`.
3. `ThemeToggle` in the rail, with tests.
4. Check by hand: reload keeps the mode, and there is no flash of light when dark is saved. Look at the first paint with the cache disabled.

### Phase 4: charts, stages and messages

1. Charts read their colors from variables. Check that Recharts accepts `var(--x)` in its `fill` and `stroke` props (see Risks). If it doesn't, read the computed values once per mode, in one helper.
2. `stages.ts` colors from tokens.
3. Toaster, dialog overlay, row menus, popovers, tooltips and the drag overlay follow the mode.
4. Go through every screen in dark mode: dashboard, the three lists, the three record pages, pipeline, every dialog (forms, delete, reopen), a toast, the quick search, the empty states and the error states. Fix anything that still shows a light color.

### Phase 5: tests, screenshots and docs

1. `e2e/theme.spec.ts`.
2. Save the two dark screenshots next to the light ones, named `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`.
3. Update `docs/spec.md` (token rows) and `docs/STATUS.md`.
4. `npm run check` passes. Fix what it finds instead of weakening a rule.
5. Review, then the deploy step in `docs/IMPROVE.md`, as `AGENTS.md` says.

## Risks

1. **Light mode changes by accident.** Moving colors into tokens can shift a shade. Mitigation: phase 1 changes nothing visible and is compared against baseline screenshots. Tints change from `white` to `var(--panel)`, which is the same value in light mode.
2. **Hard-coded colors left behind.** A missed hex shows as a light patch in dark mode. Mitigation: after phase 4, search `frontend/src` for hex, `rgb(` and `rgba(` outside `tokens.css`, and the screen-by-screen walk through.
3. **`--ink` used as a background.** A background left on `--ink` would turn Sea Mist in dark mode and hide its text. Mitigation: phase 1 moves each of these to `--deep` before any dark value exists. Search for `background: var(--ink)` at the end.
4. **Contrast failures.** Cerulean and Raspberry used as text probably fall under 4.5:1 on the dark page. Tints on the deep teal panel and `--ink-muted` on both surfaces also need checking. Mitigation: pick the values by ratio and have `contrast.test.ts` fail on any pairing under 4.5:1. The test lists the pairings by hand, so a new pairing needs a new line.
5. **Recharts and `var()`.** SVG attributes written by Recharts might not resolve CSS variables, or may need re-rendering on a mode switch. Mitigation: try it in phase 4. The fallback is one helper that reads the computed variable values, called when the mode changes.
6. **Flash of the wrong mode.** React mounts after the HTML paints. Mitigation: the inline script sets `data-theme` before the app loads. The e2e test reloads and checks it.
7. **Shadows and separation on the dark panel.** Dialogs and dragged cards use a soft shadow, which barely shows on a dark panel over a dark page. Mitigation: check them in phase 4. If a dialog does not read, use a lighter overlay or a faint panel tint through a token (`--raised`). No outline is added, because panels have none.
8. **Contrast test is partly tied to how colors are written.** It parses `tokens.css`, including `color-mix` and alpha values. Mitigation: keep it small, resolve colors in one helper, and test the helper against known values.
9. **Screenshots drift.** Sample dates move with the day the seed runs. Mitigation: take all four from one fresh `npm run seed`, one after another.
10. **Spec and tokens are out of step.** The spec table lacks some tokens that exist. Mitigation: phase 5 adds the rows.

## Proof

### Unit tests (Vitest)

`frontend/src/lib/theme.test.ts`
- `readTheme` returns `light` with nothing stored.
- It returns `dark` when `dark` is stored, and `light` for any other value or if reading storage throws.
- `saveTheme` stores the value under `accountable-theme`, and doesn't throw if storage is blocked.
- `applyTheme("dark")` sets `data-theme="dark"` on the root element, and `applyTheme("light")` sets it back to `light`.

`frontend/src/app/ThemeToggle.test.tsx`
- In light mode it is named "Switch to dark mode", and in dark mode "Switch to light mode".
- Clicking it changes the root `data-theme` and the stored value, and the name flips.
- It starts from the mode already on the page.

`frontend/src/styles/contrast.test.ts`
- Each text token on each surface it is used on (`--ink`, `--ink-muted`, the `-text` tokens, the link color on `--page` and `--panel`; Midnight text on Sea Green, Marigold, Coral and on Won in dark mode; white on Cerulean, Raspberry and Midnight; `--mist` on `--deep`) is at least 4.5:1, in light and in dark.
- The color helper gives known ratios (black on white is 21:1) and handles `color-mix` and alpha.

Existing tests (`app.test.tsx`, `Details.test.tsx`, `StageChip`, `stages.test.ts` and others) must keep passing. `stages.test.ts` is updated if it asserts hex values that are now tokens.

### End-to-end tests (Playwright, `e2e/theme.spec.ts`)

These use the shared fixture, so they also fail on console errors and on requests outside localhost.

1. **Starts in light mode:** on a fresh browser context the page has no dark mode, the page background is `#F0F4F5`, and the toggle reads "Switch to dark mode".
2. **Toggle switches the mode:** clicking it turns the page background to `#04232E` and a panel to deep teal `#0A2F3C`, and the toggle now reads "Switch to light mode".
3. **Remembered after a reload:** switch to dark, reload, and the page is still dark. Switch back to light, reload, and it is light.
4. **Stays on every page:** in dark mode, go to Organizations, Contacts, Deals, Pipeline and a record page. Each is dark, and each shows the toggle.
5. **Dialogs and messages follow:** in dark mode open the Add deal dialog and save one. The dialog background is dark (the raised tint of the deep teal panel) and the toast background is the dark panel color, not white.
6. **No flash:** with dark saved, the `data-theme` attribute is already `dark` on the first `domcontentloaded`, before the app's script has rendered.

### By hand, recorded in `docs/STATUS.md`

- The four screenshots in `docs/changes/dark-mode/`.
- Light screenshots before and after phase 1 look the same.
- The screen-by-screen walk in phase 4, including a chart tooltip, the pipeline drag overlay and the reopen dialog.
- `npm run check` output, passing.
