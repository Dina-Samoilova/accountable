# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings across every round (`git log` shows one commit per round of fixes), what the person corrected and what the checks caught.
2. A mistake counts as repeated if it showed up in two review rounds or twice in one. For a repeated mistake, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. If the mistake broke a rule that was already written down, writing it again won't help: make a tool or the test setup prevent it, prove that it does, and delete the rule.
3. Remove anything out of date. Search the docs and the skills for values this change moved, not only for the files it touched.
4. Record what you changed in `docs/STATUS.md` in a line or two, and run `npm run check` again if any file other than a document changed.
5. If the change hasn't been committed yet, there are no review rounds in `git log`. Use the review section of `docs/STATUS.md` instead.
6. Improve this file, so that the next round makes a better change. Keep this as the last step.
