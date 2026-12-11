# Dashboard and pipeline mockups

Three visual directions for the MVP, each an HTML file with a screenshot beside it. Every mockup shows the dashboard and the pipeline board at 1440px wide, following `docs/spec.md` and the brand skill. The fonts are the real brand fonts, self-hosted in `fonts/`, so the mockups render offline.

| # | File | Screenshot | Direction |
|---|---|---|---|
| 1 | `mockup-1.html` | `mockup-1.png` | **Midnight rail.** Full dark sidebar, white panels on mist, green line chart, horizontal funnel. Calm and dense, closest to a classic CRM. |
| 2 | `mockup-2.html` | `mockup-2.png` | **Editorial daylight.** White top bar, large Instrument Serif greeting, a single KPI band, tinted pipeline columns. Airier and more distinctive, slightly less dense. |
| 3 | `mockup-3.html` | `mockup-3.png` | **Command centre.** Narrow icon rail, dark hero panel with the revenue chart, solid stage-coloured column headers. Boldest, best for at-a-glance figures, most colour on screen. |

## What each shows

All three use the same sample figures, so they can be compared directly: $612,000 revenue won, 8 deals won, $1,284,000 open pipeline, $561,800 expected. The dashboard has a line chart, a bar chart, a six-stage pipeline visual, 10 recent activity entries and overdue and upcoming follow-ups. The board has six columns, totals, late cards and add-deal rows.

## Making the screenshots

From the repo root:

```powershell
npx playwright screenshot --channel chrome --viewport-size "1440,900" --full-page --wait-for-timeout 1200 "file:///<path>/docs/mockups/mockup-1.html" docs/mockups/mockup-1.png
```

The mockups open directly in Chrome, so they can also be reviewed without the screenshot.

## Choosing

The chosen direction is **mockup 1, "Midnight rail"**. It is the visual reference for the build: full Midnight sidebar, white panels on Sea Mist, a Sea Green line chart and a horizontal funnel. Behaviour comes from `docs/spec.md`, not the mockups, wherever the two differ.

Pick one file, then the choice and the reasons go into `docs/spec.md`. The other two stay here as a record. Elements can be mixed, but the build follows one direction so the result stays coherent.
