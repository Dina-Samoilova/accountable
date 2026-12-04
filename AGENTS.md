# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: the whole product as it stands today. Read this first
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: the coding standards. Follow them when writing code
- `docs/changes/<branch name>/`: one folder per change, named after its branch, with its `intent.md` (what the change is for) and `plan.md` (how it is built)

Only read the current change's folder, the one named after the current branch. Don't read the other folders in `docs/changes/`: they are history.

Update `docs/spec.md` when a change alters what the product does, and `docs/STATUS.md` when you finish a piece of work

## Testing

`npm test` runs the backend (pytest), frontend (Vitest) and end-to-end (Playwright) tests, and fails if any fail. Run it before finishing work.
