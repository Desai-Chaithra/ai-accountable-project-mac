import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StageChip, StatusChip } from "./StageChip";
import type { Stage, Status } from "./queries";

describe("StageChip", () => {
  it.each([
    ["new", "New", "bg-sea-green"],
    ["qualified", "Qualified", "bg-marigold"],
    ["proposal", "Proposal", "bg-coral"],
    ["negotiation", "Negotiation", "bg-chip-info"],
    ["won", "Won", "bg-ink"],
    ["lost", "Lost", "bg-chip-alert"],
  ] as [Stage, string, string][])("shows %s as %s", (stage, name, toneClass) => {
    render(<StageChip stage={stage} />);
    const chip = screen.getByText(name);
    expect(chip.className).toContain(toneClass);
  });
});

describe("StatusChip", () => {
  it.each([
    ["lead", "Lead", "bg-coral"],
    ["qualified", "Qualified", "bg-marigold"],
    ["customer", "Customer", "bg-sea-green"],
  ] as [Status, string, string][])("shows %s as %s", (status, name, toneClass) => {
    render(<StatusChip status={status} />);
    const chip = screen.getByText(name);
    expect(chip.className).toContain(toneClass);
  });
});
