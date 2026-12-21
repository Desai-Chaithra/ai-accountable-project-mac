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

## Decisions

- **The choice lives in the browser, in localStorage.** No table, migration or API route is needed. Another browser, or another profile, starts in light mode.
- **The brand fills stay exactly as they are.** Sea Green, Marigold, Coral, Cerulean, Raspberry and Midnight keep their current values in both modes. Only the page, panel, ink, muted ink, grid and similar surface tokens get dark values, so stage colors keep their meaning.
- **This change updates `docs/spec.md`.** Dark mode joins the product there: the Scope no longer excludes it, N3 describes both modes, and the color tokens section says how the two sets of values are kept in one place.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/
4. docs/spec.md describes dark mode as part of the product, with no leftover line saying it's out of scope.
