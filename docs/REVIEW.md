# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan:** the change does what `docs/spec.md` and the current change's `intent.md` and `plan.md` say, with nothing missing and nothing extra. Unplanned files, such as lockfile changes with no dependency change, are findings.
- **Undocumented code:** anything the code does that `docs/spec.md` doesn't describe is a finding. Describe it in the spec or take it out of the product.
- **Standards:** the change follows the coding guidelines in `docs/STANDARDS.md`.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
