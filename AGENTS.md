# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: a short summary of the whole product as it stands today, with an index of the area files. Read this first
- `docs/specs/<area>.md`: the detail, one file per product area. Read only the ones the current change touches
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: the coding standards. Follow them when writing code
- `docs/changes/<branch name>/`: one folder per change, named after its branch, with its `intent.md` (what the change is for) and `plan.md` (how it is built)

Only read the current change's folder, the one named after the current branch. Don't read the other folders in `docs/changes/`: they are history.

When a change alters what the product does, update every file in `docs/specs/` it affects in the same change, and `docs/spec.md` if its summary or index is no longer right. Update `docs/STATUS.md` when you finish a piece of work

## Checks

`npm run check` runs Prettier, ESLint (TypeScript, React Hooks and accessibility rules), `ruff format`, `ruff check`, a cyclomatic complexity limit of 15 per function (ESLint `complexity`, ruff `C901`), `tsc`, `ty`, `gitleaks`, and `npm test` with unit test coverage of at least 80% for backend and frontend. It fails if any of them fails. Run it before finishing work, and fix what it finds instead of weakening a rule.

`npm run check:quick` is the same without the end-to-end tests. `npm run format` fixes the formatting.

CI (`.github/workflows/ci.yml`) runs `npm run check:quick` on every push. It leaves out the end-to-end tests, so run `npm run check` on your own computer before each merge.

## Testing

`npm test` runs the backend (pytest), frontend (Vitest) and end-to-end (Playwright) tests, and fails if any fail. Run it before finishing work.

## Deploy

Follow `docs/IMPROVE.md` at Deploy, after the review fixes and before the merge.
