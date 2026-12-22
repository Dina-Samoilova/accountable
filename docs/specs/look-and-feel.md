# Look and feel

The design, the formats for dates and money, and light and dark mode. It applies to every screen.

## R6. Formats

- R6.1 Dates are US style: "Dec 4, 2026". Month labels on charts: "Dec 2026" or "Dec" where space is short.
- R6.2 Money is in US dollars: "$12,500", no cents. Large totals on the dashboard may use "$1.2M" with the full figure in a tooltip.
- R6.3 Percent: "50%".
- R6.4 Relative follow-up labels on the dashboard: "Overdue by 3 days", "Due today", "Due in 5 days".

## R9. Light and dark mode

- R9.1 The app has a light mode and a dark mode, and three theme choices: Light, Dark and System. Light is the default.
- R9.2 The theme is chosen in the user menu (`sign-in.md`), which is on every page. System uses the device's own setting, and changes with it while the app is open.
- R9.3 The choice is kept in the browser (`localStorage`, key `accountable-theme`, value `light`, `dark` or `system`) and applied before the first paint, so a reload never flashes the wrong mode. It is per browser, not per person, so it stays after signing out and the sign-in screen uses it. The backend knows nothing about it. A missing or unreadable value means light.
- R9.4 Everything follows the mode: pages, lists, panels, forms, dialogs, menus, tooltips, chips, charts, drag overlays, sonner messages and the sign-in screen.
- R9.5 Text meets WCAG AA (4.5:1) in both modes.
- R9.6 Light mode looks the same as it did before dark mode, apart from where the theme is chosen and two slightly darker brand colors (Cerulean and Raspberry), which R9.5 needs.

## Look and feel

Follows the brand skill. Light and dark mode, built for screens 1280px wide and up.

**Chosen look: mockup B, Midnight rail** (`docs/mockups/b-midnight-rail.html` and `.png`), with the follow-up checkboxes from mockup A. It was chosen for:
- its dark Midnight navigation rail
- its dense layout, which fits the whole dashboard on one screen
- the expected-revenue figure leading the page, next to the pipeline by stage
- pipeline column headings tinted in their stage color

Mockups A and C stay in `docs/mockups/` for reference only.

**Tokens** (in `frontend/src/styles/tokens.css`, as CSS variables). Light values are on `:root`. Dark values are set once, on `:root[data-theme="dark"]`, and components use only the tokens, so no component has its own dark overrides. Recharts colors read the same variables.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--page` | `#F0F4F5` | `#04232E` | Page background |
| `--panel` | `#FFFFFF` | `#0A2F3C` deep teal | Panels, cards, table, dialogs |
| `--ink` | `#073B4C` Midnight | `#CDD8DB` Sea Mist | Text, icons, Won |
| `--ink-muted` | Midnight at 72% (65% fails 4.5:1 contrast) | Sea Mist at 80% (72% fails 4.5:1 on the Marigold and grey-blue tints) | Labels, secondary text, placeholders |
| `--line` | Midnight at 8% | Sea Mist at 8% | Table row dividers only |
| `--field-edge` | Midnight at 28% | Sea Mist at 28% | Form field and checkbox edges |
| `--mist` | `#CDD8DB` Sea Mist | same | Text and icons on `--deep` |
| `--midnight` | `#073B4C` | same | Text on Sea Green, Marigold, Coral and Sea Mist fills |
| `--white` | `#FFFFFF` | same | Text on Cerulean, Raspberry and `--deep` fills |
| `--selected` | `--deep` | `--ink` Sea Mist | The chosen tab, and the chosen Note, Call or Email |
| `--selected-text` | `--white` | `--midnight` | Text and icons on `--selected` |
| `--raised` | same as `--panel` | Sea Mist at 9% over the panel | Dialogs, menus, pickers, search results and dragged cards, so they stand out from the panel behind them |
| `--shadow-pop` | Midnight at 20%, 32px blur | black at 70% | Dialogs, menus, tooltips, dragged cards |
| `--scrim` | Midnight at 45% | black at 60% | Behind dialogs |
| `--ink-tint` | Midnight at 10% on the panel | Sea Mist at 10% on the panel | Neutral chip fill |
| `--track` | Midnight at 10% | Sea Mist at 20% | Behind the probability bar on pipeline cards |
| `--row-hover` | Cerulean at 5% on the panel | same mix | Hovered table rows |
| `--menu-hover` | same as `--ink-tint` | the page color | Highlighted item in dropdowns, row menus, the user menu and search results |
| `--selection` | Sea Green at 35% on the panel | same mix | Selected text background |
| `--rail-hover` | Sea Mist at 12% | same | Hovered rail items |
| `--plus-wash` | white at 70% | `#04232E` at 55% | Add button on pipeline columns |
| `--axis` | `#52727F` | `--ink-muted` | Chart axis labels |
| `--chart-cursor` | Midnight at 6% | Sea Mist at 10% | Hovered bar highlight |
| `--deep` | `#073B4C` Midnight | `#073B4C` Midnight | Navigation rail, the initials button and the dashboard headline block, with Sea Mist and white text on them |
| `--primary` | `#06D6A0` Sea Green, Midnight text | same | Primary buttons, New stage |
| `--primary-text` | `#047A5B` darkened Sea Green | `#06D6A0` Sea Green, already above 4.5:1 | Sea Green used as text |
| `--secondary` | `#FFC145` Marigold, Midnight text | same | Qualified stage |
| `--secondary-text` | `#8A5D00` darkened Marigold | `#FFC145` Marigold, already above 4.5:1 | Marigold used as text |
| `--tertiary` | `#F78C6B` Coral, Midnight text | same | Proposal stage |
| `--info` | `#107FA4` Cerulean, darkened so white text passes 4.5:1 | same | Negotiation stage, chart line |
| `--info-text` | `#0D6F8F` | `#4CB8DC` | Links |
| `--focus-ring` | `--info` | `--info-text` | Focus outline |
| `--alert` | `#D23E62` Raspberry, darkened so white text passes 4.5:1 | same | Delete buttons, error edges |
| `--alert-on-deep` | `#FF9DB3` light Raspberry | same | The "late" figure on the Midnight headline block |
| `--alert-text` | `#B8264B` | `#FF7D9A` | Late, overdue, errors |
| `--lost` | `#8FA5AC` grey-blue | same | Lost stage |

Midnight is dark ink in light mode and would disappear on the dark page, so in dark mode `--ink` is Sea Mist and Won uses Sea Mist, with Midnight text on it. The chosen tab or toggle does the same. The rail and the headline block keep Midnight, which is lighter than the dark page and the dark panels.

Stage colors: the four open stages use Sea Green, Marigold, Coral and Cerulean in that order. Won uses `--ink` (Midnight in light mode, Sea Mist in dark mode) and Lost uses the muted grey-blue. Raspberry is kept for "late" and "overdue" only.

Each color also has a tint (about 14% of the color on the panel, so light on white and dark on teal) for chips and chart fills. Text contrast meets WCAG AA (4.5:1) in both modes: Midnight on Sea Green, Marigold and Coral, white on Cerulean, Raspberry and Midnight, and Midnight on Sea Mist (Won in dark mode). In dark mode, chip and label text uses `--ink` on the tint.

**Type:**
- Instrument Sans for headings and body. Page titles 24px semibold, panel titles 14px semibold, body 13px, labels 11 to 12px.
- JetBrains Mono for money, percentages, counts and dates in tables and on cards, with tabular figures so columns line up.
- Instrument Serif is installed for a tagline or a quote. No screen uses it today.

**Surfaces:**
- Panels (white in light mode, deep teal in dark mode) with a 12px radius and no outline. A soft shadow appears only on cards being dragged and on dialogs.
- No one-sided borders. No line across the top of the page.
- No gradient fills. Charts use flat fills, plus at most a light fade under the revenue line.

**Layout:**
- A navigation rail 76px wide down the left:
  - It's filled Midnight in both modes, with Sea Mist icons and short labels under them: Dashboard, Orgs, Contacts, Deals, Pipeline.
  - The current section sits on a Sea Green tile with Midnight text.
  - A Sea Green "A" mark sits at the top.
- A top bar, 52px tall, across the content area on every page. The search box (`search.md`) is at the left and the user menu's initials button at the right. It has the page background, with no fill, border or line of its own.
- The initials button is a 32px circle, filled Midnight in both modes, with the initials in white.
- The sign-in screen has no rail and no top bar (`sign-in.md`).
- Under the top bar, each page starts with one row: the page title with the date or a short hint beside it, then the list's filter box, where there is one, and the Add buttons. The panels follow below it, 14px apart.

**Components:**
- Buttons: primary is Sea Green with Midnight text, secondary is the panel color with `--ink` text (white with Midnight text in light mode), and destructive is Raspberry with white text. All are 36px tall with an 8px radius.
- Stage chips: the stage color as a tint with a solid dot and Midnight text.
- Status chips: Lead uses the Cerulean tint, Qualified Marigold and Customer Sea Green.
- Late: Raspberry text on a Raspberry tint, "Late", next to the date. Overdue follow-ups use the same style.
- Forms open in a dialog 520px wide, with labels above fields and errors under them in Raspberry.
- All dropdowns in forms look the same: rounded list, tinted highlight on hover, and a checkmark on the chosen option. Long lists of records (Organization, Main contact, Contact, Deal) have a search box; short fixed lists (Log on a, Status, Stage) do not. Industry is a text box with the same list of suggestions under it.
- Date fields can be typed in. Their calendar button opens the app's own calendar (not the browser's), with Clear and Today. The chosen day is Sea Green, and days before the earliest allowed date can't be picked.
- Empty states have one plain line and an Add button, such as "No deals yet."

**Tone:** Short labels in sentence case ("Add deal", "Expected close"). No exclamation marks. Money always shows the dollar sign.
