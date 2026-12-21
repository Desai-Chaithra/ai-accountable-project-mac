import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderApp } from "../../test-utils";
import type { Dashboard } from "../queries";
import { PipelineBand } from "./PipelineBand";

type Band = Dashboard["band"];

const STAGES: Band = [
  { stage: "new", value: 120000, count: 3 },
  { stage: "qualified", value: 80000, count: 1 },
  { stage: "proposal", value: 20000, count: 2 },
  { stage: "negotiation", value: 0, count: 0 },
  { stage: "won", value: 50000, count: 1 },
  { stage: "lost", value: 10000, count: 1 },
];

describe("PipelineBand", () => {
  it("links to the pipeline", () => {
    renderApp(<PipelineBand stages={STAGES} />);

    const link = screen.getByRole("link", { name: "Open the pipeline" });
    expect(link.getAttribute("href")).toBe("/pipeline");
    expect(link.getAttribute("data-testid")).toBe("pipeline-band");
  });

  it("names every stage with its value and deal count", () => {
    renderApp(<PipelineBand stages={STAGES} />);

    expect(screen.getByTestId("band-new").textContent).toBe("New$120,0003 deals");
    expect(screen.getByTestId("band-qualified").textContent).toBe("Qualified$80,0001 deal");
    expect(screen.getByTestId("band-proposal").textContent).toBe("Proposal$20,0002 deals");
    expect(screen.getByTestId("band-negotiation").textContent).toBe("Negotiation$00 deals");
  });

  it("sizes each stage by its value", () => {
    renderApp(<PipelineBand stages={STAGES} />);

    expect(screen.getByTestId("band-new").style.flex).toBe("120000 1 0px");
    expect(screen.getByTestId("band-negotiation").style.flex).toBe("0 1 0px");
  });

  it("gives every stage an equal share when the pipeline is empty", () => {
    const empty = STAGES.map((stage) => ({ ...stage, value: 0, count: 0 }));
    renderApp(<PipelineBand stages={empty} />);

    for (const stage of empty) {
      expect(screen.getByTestId(`band-${stage.stage}`).style.flex).toBe("1 1 0px");
    }
  });

  it("keeps the brand fills and uses fixed stage text tokens, never the changing ink token", () => {
    renderApp(<PipelineBand stages={STAGES} />);

    const fresh = screen.getByTestId("band-new");
    expect(fresh.style.background).toBe("var(--color-sea-green)");
    expect(fresh.style.color).toBe("var(--color-midnight)");

    const negotiation = screen.getByTestId("band-negotiation");
    expect(negotiation.style.background).toBe("var(--color-cerulean)");
    expect(negotiation.style.color).toBe("var(--color-on-brand)");

    const won = screen.getByTestId("band-won");
    expect(won.style.background).toBe("var(--color-midnight)");
    expect(won.style.color).toBe("var(--color-sea-mist)");

    const lost = screen.getByTestId("band-lost");
    expect(lost.style.background).toBe("var(--color-raspberry)");
    expect(lost.style.color).toBe("var(--color-on-brand)");

    for (const stage of STAGES) {
      expect(screen.getByTestId(`band-${stage.stage}`).style.color).not.toBe("var(--color-ink)");
    }
  });
});
