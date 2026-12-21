# Plan: dark mode

This plan turns the dark-mode intent and the updated `docs/spec.md` into build work: which files change, in what order, what could go wrong and how we'll know it works. The intent wins over the spec and the spec wins over this plan. The spec corrections this change needs are already in `docs/spec.md`.

No new dependencies are needed. The existing React, Tailwind and Sonner packages cover everything, and the choice lives in `localStorage`.

## Files that change

The backend, database, scripts, root `package.json`, `package-lock.json` and `frontend/package.json` don't change. No table, migration or API route is added.

### Existing files

| File | Change |
|---|---|
| `docs/spec.md` | Already updated for dark mode: Scope, N3, N7, Color tokens, stage and chart wording, Chosen design and Testing. Phase 1 checks the implementation matches it. Any later token change updates this file and `styles.test.ts` together |
| `docs/STATUS.md` | Updated at the end of each phase and after the final check |
| `frontend/index.html` | A small inline script in `<head>` reads the stored choice and sets `data-theme` on `<html>` before the first paint, so dark mode never flashes light on reload |
| `frontend/src/styles.css` | Light and dark token values in one place: the existing `@theme` tokens gain dark overrides under `html[data-theme="dark"]`, plus fixed brand tokens (`--color-midnight`, `--color-on-brand`), overlay/scrim and shadow tokens, and a scrollbar token. Also sets `color-scheme` for native controls. Light token values stay identical |
| `frontend/src/components/Shell.tsx` | Adds the **Dark mode** switch beside today's date, wired to the theme hook. Gives Sonner's `Toaster` our explicit `light` or `dark` theme and panel/ink tokens, never `system` |
| `frontend/src/components/Chip.tsx` | Brand chip text uses fixed Midnight or on-brand white tokens; Won uses fixed Midnight instead of the changing ink token |
| `frontend/src/components/ConnectionMessage.tsx` | Uses the fixed on-brand white token |
| `frontend/src/components/FormDialog.tsx`, `ConfirmDelete.tsx` | Dialog overlay uses the scrim token instead of `bg-ink/40`; shadow uses its token |
| `frontend/src/components/RecordPicker.tsx` | Popover shadow uses its token |
| `frontend/src/crm/charts/ChartTooltip.tsx` | Tooltip shadow uses its token; panel and text already use tokens |
| `frontend/src/crm/Timeline.tsx` | Entry icons use fixed stage text tokens (Midnight on Sea Green, Marigold and Coral; white on Cerulean) |
| `frontend/src/crm/board/Column.tsx` | Column headers use the same fixed stage tokens as the stage table; the drop gap uses the slot token |
| `frontend/src/crm/board/DealCard.tsx` | Lifted card shadow uses the lift shadow token |
| `frontend/src/crm/charts/stageColors.ts` | Won's fill uses fixed Midnight. Stage text uses fixed Midnight, on-brand white or Sea Mist as the stage table says, never the changing ink token |
| `frontend/src/crm/charts/RevenueChart.tsx` | Revenue line and month labels stay fixed Midnight in both modes; the end dot is Midnight with a panel-colored stroke; the money axis uses ink; tooltip cursor stays legible in dark |
| `frontend/src/crm/pages/Dashboard.tsx` | Inline scrollbar colours use the scrollbar token instead of fixed Sea Mist, which would be too bright on a dark panel |
| `frontend/src/components/Shell.test.tsx` | Tests the switch's accessible name, state, toggling, application of `data-theme` and saved choice |
| `frontend/src/crm/charts/RevenueChart.test.tsx` | Updated for the fixed Midnight line, dot and month-label tokens; checks the dot stroke follows panel |
| `frontend/src/crm/charts/PipelineBand.test.tsx` | Updated for fixed Midnight fill and fixed stage text tokens instead of `--color-ink` |
| `frontend/src/crm/charts/SalesFunnel.test.tsx` | Updated for fixed stage text tokens while fills stay the brand values |
| `frontend/src/crm/StageChip.test.tsx` | Updated: Won is `bg-midnight`, not `bg-ink` |
| `e2e/quality.spec.ts` | Tab counts and order include the new switch; it is checked for a visible focus ring like every other control |

`frontend/src/crm/charts/DealsWonChart.tsx`, `SalesFunnel.tsx`, `PipelineBand.tsx`, `DataTable.tsx`, `App.tsx` and `main.tsx` need no edits: their colours already come from tokens that change correctly. `DealsWonChart`'s bars deliberately follow ink (Midnight in light, Sea Mist in dark).

### New files

| File | What it holds |
|---|---|
| `frontend/src/lib/theme.ts` | The single theme module: storage key `accountable-theme`, safe read and write, applying `data-theme="dark"` or `"light"` on `<html>`, and the `useTheme` hook. Only `"light"` and `"dark"` are accepted; anything else or a storage failure falls back to light. It never reads `matchMedia` |
| `frontend/src/lib/theme.test.ts` | Unit tests for storage, fallback, applying the attribute and ignoring the device preference |
| `frontend/src/styles.test.ts` | Token contract tests: light values unchanged, dark values match the spec, fixed brand colours equal the brand in both modes, contrast ratios, and a source guard against scattered colour literals or Tailwind `dark:` classes |
| `e2e/dark-mode.spec.ts` | The end-to-end tests listed under [Proof](#proof) |
| `docs/changes/dark-mode/dashboard-light.png` | Dashboard at 1440 by 900 in light mode with sample data |
| `docs/changes/dark-mode/dashboard-dark.png` | The same in dark mode |
| `docs/changes/dark-mode/pipeline-light.png` | Pipeline at 1440 by 900 in light mode with sample data |
| `docs/changes/dark-mode/pipeline-dark.png` | The same in dark mode |

The screenshots are captured with a one-off Playwright command or temporary script, not a committed screenshot test. No dependency is added for them.

## Order of work

There are four phases, done in this order. Each phase starts and ends with the app working and `npm run check` passing. Write the phase's tests in that phase, not at the end. Read the intent, the spec and this plan before starting a phase, use the brand skill for all UI work, and don't commit; the project owner commits at the end.

### Phase 1: tokens and theme state

1. Rework `frontend/src/styles.css` into one token set with light and dark values:
   - Keep every current light value exactly as it is.
   - Add dark values for Page, Panel, Ink, Muted ink, Sea Green text, Marigold text, Late tint, Grid and Bar, so far from the spec's token table. Stage, chip and alert fills stay untouched.
   - Add fixed tokens that never change with the mode: `--color-midnight` (`#073B4C`) and `--color-on-brand` (white), so brand fills can keep their specified text in dark mode after `--color-ink` becomes Sea Mist.
   - Add tokens for shadows (dialog, popover, chart tooltip, lifted card), the modal scrim and the scrollbar thumb, with dark-aware values.
   - Override the semantic tokens under `html[data-theme="dark"]` and set `color-scheme: dark` there and `light` on the default. Do not use Tailwind's `dark:` variant: it follows `prefers-color-scheme` by default and the intent forbids that.
2. Write `frontend/src/lib/theme.ts` and the pre-paint inline script in `frontend/index.html`. Both use the same key and fallback: only `"dark"` turns dark mode on; every other value, missing storage or a storage error means light. The script sets the attribute on `<html>` before first paint; the hook keeps it in sync when the switch is used.
3. Write `frontend/src/lib/theme.test.ts` and the token and contrast checks in `frontend/src/styles.test.ts`.

Covered: intent constraints on light mode staying identical, one place for colours, dark contrast rules and no new dependencies; spec Color tokens, N7 and part of Visual design.

Done when all unit tests pass, `styles.test.ts` shows light values unchanged and the dark colours meet the contrast ratios, and no visible UI has changed yet.

### Phase 2: the switch, messages and surfaces

1. Add the Dark mode switch to the top bar in `Shell.tsx`, beside today's date, using `useTheme`. Give it an accessible name and a switch role and state, visible focus ring and keyboard operation. Toggling updates `localStorage` and the document attribute immediately.
2. Make `Shell`'s `Toaster` use our explicit mode, never `system`, and style the toast with the panel and ink tokens so messages match in both modes.
3. Replace every scattered or mode-unsafe colour in the non-chart components: `Chip`, `Timeline`, `ConnectionMessage`, `FormDialog`, `ConfirmDelete`, `RecordPicker`, `ChartTooltip`, `DealCard`, `Dashboard` scrollbars, and the `.btn-danger` white in `styles.css`. Use only tokens and fixed brand tokens.
4. Update `Shell.test.tsx` and `e2e/quality.spec.ts` (tab order, focus ring). Write the first tests in `e2e/dark-mode.spec.ts`: default light, toggling, the switch present on every section and record page, the choice surviving a reload, and the device's dark preference being ignored.
5. Check by eye in Chrome that dialogs, the record picker, toasts and chips follow both modes.

Covered: spec N7, Color tokens, Shell and the token rules in Visual design; intent's toggle, remembered choice, dialogs and messages.

Done when the switch works on every page and survives a reload, dialogs and messages follow the mode, and the updated tests pass.

### Phase 3: charts and fixed brand colours

1. Update `stageColors.ts` so fills use the fixed brand colours (Won uses fixed Midnight) and text uses fixed Midnight, on-brand white or Sea Mist per the stage table. Update `Column.tsx` headers and `Timeline.tsx` icons to the same fixed tokens.
2. Update `RevenueChart.tsx`: line and dashed segment use fixed Midnight, the current-month dot is Midnight with a panel stroke, and month labels on the Sea Green fill stay Midnight. Keep the money axis and tooltip text on the ink token, the bars of `DealsWonChart` on ink and the so-far bar on `Bar, so far`. Check `SalesFunnel` and `PipelineBand` use the updated stage colours.
3. Update the chart and chip unit tests that assert old token names. Add checks that fixed brand tokens stay fixed and that chart series use the right token in each mode.
4. Extend `e2e/dark-mode.spec.ts` to check charts, dialogs and messages in dark mode: computed fills and strokes, panel and scrim colours, and toast text and background.
5. Now that the sweep is complete, add the source guard to `styles.test.ts` that fails on hex or `rgb()` literals outside `styles.css` and on Tailwind `dark:` utilities in `frontend/src`.

Covered: spec Stage, chip and chart colours, Charts, and the dark chart rules; intent's charts and fixed brand fills.

Done when the dashboard and pipeline are checked by eye in dark mode, every fixed brand use is on its own token, the source guard passes and all tests pass.

### Phase 4: proof, screenshots and close-out

1. Finish `e2e/dark-mode.spec.ts` against every item under [Proof](#proof): all five sections and the three record pages, computed dark and light colours, reload persistence, device preference ignored, keyboard toggle, dialogs, toasts and charts.
2. Capture the four screenshots using the sample data at 1440 by 900 with reduced motion on, waiting for fonts and the charts to finish drawing, and no hover, focus or dialog in view. Save them in `docs/changes/dark-mode/`. Compare the two light screenshots with `docs/mockups/4-chosen-design-dashboard.png` and `pipeline.png`, and check the two dark screenshots against the brand skill and the spec's dark tokens.
3. If looking at the screenshots calls for a dark value change, change `styles.css`, the spec's token table and `styles.test.ts` together, then recapture.
4. Run `npm run check` and confirm it passes. Check `docs/spec.md` has no leftover light-only wording and update `docs/STATUS.md` with what was done and the final test counts. Don't commit.

Covered: all four success criteria in the intent and the dark-mode parts of the spec's Quality section.

## Risks

1. **Ink is used for both changing text and fixed Midnight fills.** `--color-ink` becomes Sea Mist in dark mode, but today it also colours the Won column header and chip, stage icons on Sea Green, Marigold and Coral, the revenue line and month labels on the Sea Green fill, and chart stage labels. Left alone, all of those would flip to the wrong colour in dark mode. The plan adds fixed `--color-midnight` and `--color-on-brand` tokens and audits every `ink` use. Tests assert fixed Midnight on Won, the revenue line and stage text. This is the main correctness risk.
2. **Tailwind's `dark:` classes follow the device.** Tailwind's default dark variant is `prefers-color-scheme`, which would break the intent's rule against following the device setting. All differences come from token overrides under `html[data-theme="dark"]`, never `dark:` utilities. A source guard rejects `dark:` in `frontend/src`, and an end-to-end test emulates a dark device and still expects light.
3. **Flash of light mode on load.** Applying the saved theme in a React effect would paint light first before switching to dark. The inline script in `index.html` sets `data-theme` before first paint and uses the same storage key and fallback as `theme.ts`. The end-to-end test reloads in dark mode and checks the attribute and computed colours.
4. **Fixed brand fills against the dark page.** Keeping the brand fills means Midnight on the dark page is only 1.35:1, so the Won column header is a very subtle block on the dark page. Its text stays readable at 8.3:1. This follows the intent's decision to keep fills unchanged; check it by eye in the dark pipeline screenshot and don't silently change the brand fill.
5. **Charts mixing series colour and text colour.** The revenue line must stay fixed Midnight against Sea Green (6.4:1), while axis and tooltip text follow ink, and the bar chart's bars follow ink (Sea Mist in dark). Month labels on the Sea Green fill must stay Midnight, not follow ink. Tests assert the line, dot, bars and labels use the right tokens; the light screenshot review checks no visible regression.
6. **Overlays, shadows and toasts are easy to miss.** `bg-ink/40` would become a pale scrim in dark mode, and hard-coded Midnight shadows and Sonner's default light styling would look wrong. Move all of them onto tokens and pass our own mode to `Toaster`, never `system`. End-to-end tests check dialog, picker and toast colours in dark mode.
7. **Very subtle dark surfaces.** Row hover, inputs and the funnel pill use the Page colour on black panels, only 1.29:1, and the dark late tint is close to the page. That is intended for a quiet look, but it may read as too quiet in the screenshots. If a new surface token is needed, add it to the spec's token table, `styles.css` and `styles.test.ts` together rather than changing a shared token for one component.
8. **Dark values were set from contrast maths, not from a mockup.** The brand skill gives the page, panels and ink, but the muted, text, late-tint, grid, so-far and shadow values are new. The contrast tests enforce the spec's ratios (4.5:1 for body text, 3:1 for controls); the screenshot review checks they also look right. Any change must keep the spec table, tokens and tests in step.
9. **Existing tests assert old colour tokens.** `StageChip.test.tsx`, `RevenueChart.test.tsx`, `PipelineBand.test.tsx` and `SalesFunnel.test.tsx` name `bg-ink`, `var(--color-ink)` and so on. Update them in the phase that changes the component, so the suite never goes red for long. Add a check that light token values and light computed colours are unchanged, because light mode must look exactly as it does today.
10. **Tab order and keyboard access change.** The new switch is one more stop in the top bar, which will shift `e2e/quality.spec.ts`'s fixed tab counts and could hide a lost focus ring. Update its counts and assert the switch has a visible focus ring and works from the keyboard. Its accessible name and on/off state must be announced, not conveyed by colour alone.
11. **Storage quirks and wrong browsers.** Private mode, blocked storage or an old or malformed value can make `localStorage` throw or return something unexpected. `theme.ts` catches errors and defaults to light; another browser or profile starts light, as decided. Unit tests cover missing, invalid and throwing storage; no code reads `matchMedia`.
12. **Screenshots taken at the wrong moment.** Charts animate in and fonts load late, so an early capture can show a half-drawn chart. Capture with sample data, reduced motion on, fonts ready, charts drawn and no hover or focus, at 1440 by 900. Screenshots are taken from a seeded copy, never from real data.

## Proof

### Unit tests (Vitest)

- **`frontend/src/lib/theme.test.ts`** (new): defaults to light with nothing stored; reads and applies `"dark"`; ignores invalid values and storage errors; writes the choice on toggle; updates `data-theme`; does not use `matchMedia`, even when the device reports dark.
- **`frontend/src/styles.test.ts`** (new): every light token equals its pre-change spec value; dark tokens equal the spec table; fixed brand tokens equal the brand in both modes; body text meets 4.5:1 on page and panel in both modes (ink, muted ink, Sea Green text, Marigold text), late-card text meets 4.5:1 on its tint, primary button text meets 4.5:1 on Sea Green, and focus rings meet 3:1 on page and panel; no colour literals or `dark:` utilities appear outside `styles.css`.
- **`frontend/src/components/Shell.test.tsx`**: renders a Dark mode switch with an accessible name and off state by default; toggling turns it on, sets `data-theme="dark"` and stores `"dark"`; reloading a shell with stored dark starts on; the switch sits in the top bar on every shell route.
- **`frontend/src/crm/StageChip.test.tsx`**: stage tones use fixed brand colours; Won uses fixed Midnight and Sea Mist.
- **`frontend/src/crm/charts/RevenueChart.test.tsx`**: line and dashed segment use fixed Midnight, month labels use fixed Midnight, and the current-month dot is Midnight with a panel stroke; axis text stays ink.
- **`frontend/src/crm/charts/PipelineBand.test.tsx`**: stage fills stay the brand values, Won's fill is fixed Midnight, and stage text uses fixed Midnight or on-brand white rather than the changing ink token.
- **`frontend/src/crm/charts/SalesFunnel.test.tsx`**: segment fills stay the brand values and stage names use the fixed stage text tokens; values still use ink.
- All other existing unit tests continue to pass, including the chart bar test, board tests, layout tests and coverage thresholds.

### End-to-end tests (Playwright)

- **`e2e/dark-mode.spec.ts`** (new), using the existing fixture that fails on console errors and outside requests:
  1. A fresh browser is in light mode, with the switch off and light page and panel colours.
  2. Turning the switch on changes the document to dark and the computed page, panel and ink colours to the spec's dark values; the switch shows on and stays on across all five sections and all three record pages; toggling it off restores the light colours exactly.
  3. The choice survives a page reload and a new page in the same browser context: dark stays dark, then switching to light and reloading stays light.
  4. The device's own dark setting is ignored: emulating a dark colour scheme with no stored choice stays light, and a stored light choice stays light.
  5. In dark mode, a form dialog, the delete dialog, the record picker and a message follow the mode (panel, scrim and text colours), and the charts use the right tokens: Sea Green area, fixed Midnight revenue line in both modes, Sea Mist bars and the so-far tint in dark.
  6. The switch works from the keyboard and shows a focus ring in both modes.
- **`e2e/quality.spec.ts`** (updated): tab order includes the Dark mode switch with a visible focus ring, and the existing checks for no sideways scrolling and no console errors still pass.
- **`npm run check`** passes, including Prettier, ESLint, complexity, ruff, `tsc`, `ty`, gitleaks, unit coverage and all end-to-end tests.

### By eye and saved proof

- The four screenshots exist in `docs/changes/dark-mode/`: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`, at 1440 by 900 with sample data.
- The light screenshots match the chosen mockup; the dark screenshots match the brand skill and the spec's dark tokens, are legible by eye, and show dialogs and messages unchanged apart from their token colours.
- `docs/STATUS.md` records the change and the final passing test counts.
