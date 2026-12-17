import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Dashboard } from "../queries";
import { MonthsTable } from "./MonthsTable";

type Month = Dashboard["months"][number];

const MONTHS: Month[] = [
  { month: "2025-10", label: "Oct", revenue: 1250, deals: 1 },
  { month: "2025-11", label: "Nov", revenue: 400000, deals: 12 },
  { month: "2025-12", label: "Dec", revenue: 0, deals: 0 },
];

describe("MonthsTable", () => {
  it("lays the figures behind the charts out by month", () => {
    render(<MonthsTable months={MONTHS} caption="Revenue and deals won per month" />);

    expect(screen.getByRole("table", { name: "Revenue and deals won per month" })).toBeTruthy();
    for (const heading of ["Month", "Revenue won", "Deals won"]) {
      expect(screen.getByRole("columnheader", { name: heading })).toBeTruthy();
    }

    const rows = screen.getAllByRole("row");
    // A header row plus one row per month.
    expect(rows).toHaveLength(MONTHS.length + 1);
    expect(rows[1].textContent).toBe("Oct$1,2501");
    expect(rows[2].textContent).toBe("Nov$400,00012");
    expect(rows[3].textContent).toBe("Dec$00");
  });

  it("gives each month's name the row scope", () => {
    render(<MonthsTable months={MONTHS} caption="Monthly figures" />);

    const october = screen.getByRole("rowheader", { name: "Oct" });
    expect(october.getAttribute("scope")).toBe("row");
  });

  it("keeps the caption and headings when there are no months yet", () => {
    render(<MonthsTable months={[]} caption="Monthly figures" />);

    expect(screen.getByRole("table", { name: "Monthly figures" })).toBeTruthy();
    expect(screen.getAllByRole("columnheader")).toHaveLength(3);
    expect(screen.getAllByRole("row")).toHaveLength(1);
  });
});
