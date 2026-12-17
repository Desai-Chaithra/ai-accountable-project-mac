import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { App, queryClient } from "./App";
import type { Dashboard } from "./crm/queries";
import { META, mockApi, user } from "./test-utils";

const MONTHS = [
  ["2026-01", "Jan"],
  ["2026-02", "Feb"],
  ["2026-03", "Mar"],
  ["2026-04", "Apr"],
  ["2026-05", "May"],
  ["2026-06", "Jun"],
  ["2026-07", "Jul"],
  ["2026-08", "Aug"],
  ["2026-09", "Sep"],
  ["2026-10", "Oct"],
  ["2026-11", "Nov"],
  ["2026-12", "Dec"],
].map(([month, label], index) => ({ month, label, revenue: index > 8 ? 2500 : 0, deals: index > 8 ? 1 : 0 }));

const DASHBOARD: Dashboard = {
  today: "2026-11-15",
  overdue_follow_ups: 1,
  late_deals: 0,
  revenue_this_month: 5000,
  revenue_last_month: 2500,
  deals_won_this_month: 2,
  deals_won_last_month: 1,
  open_pipeline: 50000,
  open_deals: 3,
  expected_revenue: 20000,
  expected_share: 40,
  months: MONTHS,
  band: [
    { stage: "new", value: 20000, count: 1 },
    { stage: "qualified", value: 30000, count: 2 },
  ],
  funnel: [
    { stage: "new", value: 50000, carried: null },
    { stage: "qualified", value: 30000, carried: 60 },
  ],
  follow_ups: { overdue: 1, upcoming: 0, items: [] },
  recent: [],
};

beforeEach(() => {
  queryClient.clear();
  window.history.replaceState({}, "", "/");
});

describe("the app", () => {
  it("opens on the dashboard, inside the shell", async () => {
    mockApi({ "GET /meta": META, "GET /dashboard": DASHBOARD });
    render(<App />);

    expect(screen.getByText("Accountable")).toBeTruthy();
    expect(await screen.findByRole("heading", { level: 1, name: "Dashboard" })).toBeTruthy();
    expect((await screen.findByTestId("revenue-this-month")).textContent).toBe("$5,000");
  });

  it("moves between pages from the shell, and has a place for an address that leads nowhere", async () => {
    mockApi({ "GET /meta": META, "GET /dashboard": DASHBOARD, "GET /organizations": [] });
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Dashboard" });

    await user().click(screen.getByRole("link", { name: "Organizations" }));

    expect(await screen.findByText("No organizations yet. Add the first one.")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Organizations" })).toBeTruthy();

    act(() => {
      window.history.pushState({}, "", "/there-is-no-such-page");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    expect(await screen.findByRole("heading", { level: 1, name: "This page no longer exists" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Dashboard" }).getAttribute("href")).toBe("/");

    await user().click(screen.getByRole("link", { name: "Back to Dashboard" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Dashboard" })).toBeTruthy();
  });
});
