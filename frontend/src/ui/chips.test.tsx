import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LateBadge } from "./LateBadge";
import { StageChip } from "./StageChip";
import { StatusChip } from "./StatusChip";
import type { Stage, Status } from "../api/types";

const STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
const STATUSES: Status[] = ["lead", "qualified", "customer"];

const STAGE_LABELS = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"];
const STATUS_LABELS = ["Lead", "Qualified", "Customer"];

describe("StageChip", () => {
  it("renders every stage with its label and tone", () => {
    STAGES.forEach((stage, index) => {
      const { unmount } = render(<StageChip stage={stage} />);
      const chip = screen.getByText(STAGE_LABELS[index]);
      expect(chip).toHaveClass("chip", stage);
      expect(chip).toHaveAttribute("data-stage", stage);
      unmount();
    });
  });
});

describe("StatusChip", () => {
  it("renders every status with its label and tone", () => {
    STATUSES.forEach((status, index) => {
      const { unmount } = render(<StatusChip status={status} />);
      const chip = screen.getByText(STATUS_LABELS[index]);
      expect(chip).toHaveClass("chip", status);
      unmount();
    });
  });
});

describe("LateBadge", () => {
  it("says LATE and explains itself", () => {
    render(<LateBadge />);
    expect(screen.getByText("LATE")).toHaveClass("late-badge");
    expect(screen.getByTitle("Close date has passed")).toBeInTheDocument();
  });
});
