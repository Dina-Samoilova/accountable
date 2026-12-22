# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

The spec is `docs/spec.md` (the summary and index) and the area files in `docs/specs/`. Read `docs/spec.md` first, then the area files the change touches, going by the code it changes and not only by the spec files it edits.

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what those documents say, with nothing missing and nothing extra.
- **Described by the spec:** flag any code that adds or changes behavior the area files don't describe. Either every area file it affects is updated in the same change or the code goes. Flag `docs/spec.md` too if its summary or index no longer matches the area files.
- **Follows STANDARDS.md:** check the change against `docs/STANDARDS.md` and flag anything that breaks it.
- **Docs match the final state:** after any fix, check that `docs/STATUS.md` (test counts, what was checked), the screenshots in the change's folder, and any other document that names a value the change moved (such as the brand skill) still say what is true. A fix that changes a value or adds a test makes them stale.
- **Checks are not loosened:** flag a lowered threshold, an exception list or a new ignore in a check, unless the spec says the same. A claim in the spec that a test no longer backs is Important.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.