# Improve the harness

Run this at Deploy, after the review fixes and before the merge. Leave the commits to the project owner.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught and missed. Check the git history to see whether the same mistake has happened before.
2. For a mistake that has happened twice, fix its cause:
   - Add a short rule to `AGENTS.md` or `docs/REVIEW.md`.
   - If the person owns the rule, suggest a change to `docs/STANDARDS.md` instead.
   - If a tool can catch it, add the check to `npm run check` instead.
3. Remove anything out of date, including duplicate files.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.
