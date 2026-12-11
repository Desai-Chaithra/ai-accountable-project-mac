import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import type { TimelineEvent } from "../api/types";
import { Timeline } from "./Timeline";

function event(overrides: Partial<TimelineEvent>): TimelineEvent {
  return {
    kind: "activity",
    id: 1,
    type: "note",
    text: "A note",
    record_type: "contact",
    record_id: 1,
    record_name: "Priya Nair",
    context: "Northwind Retail",
    occurred_on: "2026-12-10",
    follow_up_on: null,
    follow_up_done: false,
    editable: true,
    ...overrides,
  };
}

const EVENTS: TimelineEvent[] = [
  event({ id: 1, text: "Newest note", occurred_on: "2026-12-10" }),
  event({
    id: 2,
    kind: "stage",
    type: "stage",
    text: "Moved from Proposal to Negotiation",
    record_type: "deal",
    record_id: 4,
    record_name: "ERP discovery",
    occurred_on: "2026-12-08",
    editable: false,
  }),
  event({ id: 3, type: "call", text: "Oldest call", occurred_on: "2026-11-30" }),
];

function show(events: TimelineEvent[]) {
  return render(
    <MemoryRouter>
      <Timeline
        events={events}
        today="2026-12-10"
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    </MemoryRouter>,
  );
}

describe("Timeline", () => {
  it("renders in the order the API returned, newest first", () => {
    show(EVENTS);
    const texts = screen.getAllByRole("article").map((row) => row.textContent);
    expect(texts[0]).toContain("Newest note");
    expect(texts[1]).toContain("Moved from Proposal to Negotiation");
    expect(texts[2]).toContain("Oldest call");
  });

  it("marks stage entries read-only and leaves activities editable", () => {
    show(EVENTS);
    const [activity, stage] = screen.getAllByRole("article");
    expect(activity?.querySelector('[aria-label^="Actions for"]')).not.toBeNull();
    expect(stage?.querySelector('[aria-label^="Actions for"]')).toBeNull();
  });

  it("links each entry to its own record", () => {
    show(EVENTS);
    const contactLinks = screen.getAllByRole("link", { name: "Priya Nair" });
    expect(contactLinks[0]).toHaveAttribute("href", "/contacts/1");
    expect(screen.getByRole("link", { name: "ERP discovery" })).toHaveAttribute(
      "href",
      "/deals/4",
    );
  });

  it("shows follow-up dates and flags overdue ones", () => {
    show([
      event({ id: 9, text: "Chase the proposal", follow_up_on: "2026-12-01" }),
      event({ id: 10, text: "Send the deck", follow_up_on: "2026-12-14" }),
    ]);
    expect(screen.getByText(/Follow up 1 Dec/)).toHaveTextContent("overdue");
    expect(screen.getByText(/Follow up 14 Dec/)).not.toHaveTextContent("overdue");
  });

  it("shows the empty message when there is nothing to show", () => {
    show([]);
    expect(screen.getByText("Nothing logged yet")).toBeInTheDocument();
  });
});
