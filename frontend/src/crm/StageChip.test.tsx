import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StageChip, StatusChip } from "./StageChip";
import type { Stage, Status } from "./queries";

describe("StageChip", () => {
  it.each([
    ["new", "New", "bg-sea-green", "text-midnight"],
    ["qualified", "Qualified", "bg-marigold", "text-midnight"],
    ["proposal", "Proposal", "bg-coral", "text-midnight"],
    ["negotiation", "Negotiation", "bg-chip-info", "text-on-brand"],
    ["won", "Won", "bg-midnight", "text-sea-mist"],
    ["lost", "Lost", "bg-chip-alert", "text-on-brand"],
  ] as [Stage, string, string, string][])("shows %s as %s in fixed brand colours", (stage, name, fill, ink) => {
    render(<StageChip stage={stage} />);
    const chip = screen.getByText(name);
    expect(chip.className).toContain(fill);
    expect(chip.className).toContain(ink);
  });
});

describe("StatusChip", () => {
  it.each([
    ["lead", "Lead", "bg-coral", "text-midnight"],
    ["qualified", "Qualified", "bg-marigold", "text-midnight"],
    ["customer", "Customer", "bg-sea-green", "text-midnight"],
  ] as [Status, string, string, string][])("shows %s as %s in fixed brand colours", (status, name, fill, ink) => {
    render(<StatusChip status={status} />);
    const chip = screen.getByText(name);
    expect(chip.className).toContain(fill);
    expect(chip.className).toContain(ink);
  });
});
