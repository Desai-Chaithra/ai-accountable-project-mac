import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { mockApi, renderApp, user } from "../../test-utils";
import type { Dashboard as Figures, TimelineEntry } from "../queries";
import { Dashboard } from "./Dashboard";

const LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function months(revenue: number[], deals: number[]): Figures["months"] {
  return LABELS.map((label, index) => ({
    month: `2026-${String(index + 1).padStart(2, "0")}`,
    label,
    revenue: revenue[index] ?? 0,
    deals: deals[index] ?? 0,
  }));
}

const RECENT: TimelineEntry[] = [
  {
    kind: "activity",
    id: 9,
    at: "2026-11-14T10:30:00Z",
    type: "call",
    description: "Called about the renewal",
    follow_up_date: null,
    follow_up_done: false,
    about: { kind: "deal", id: 7, name: "Annual support" },
  },
  {
    kind: "stage_change",
    id: 3,
    at: "2026-11-13T09:00:00Z",
    type: null,
    description: "Moved from Proposal to Negotiation",
    follow_up_date: null,
    follow_up_done: false,
    about: { kind: "contact", id: 4, name: "Sam Carter" },
  },
];

const DASHBOARD: Figures = {
  today: "2026-11-15",
  overdue_follow_ups: 2,
  late_deals: 1,
  revenue_this_month: 5000,
  revenue_last_month: 2500,
  deals_won_this_month: 2,
  deals_won_last_month: 1,
  open_pipeline: 50000,
  open_deals: 3,
  expected_revenue: 20000,
  expected_share: 40,
  months: months([0, 0, 0, 0, 0, 0, 0, 0, 0, 2500, 5000], [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2]),
  band: [
    { stage: "new", value: 20000, count: 1 },
    { stage: "qualified", value: 30000, count: 2 },
  ],
  funnel: [
    { stage: "new", value: 50000, carried: null },
    { stage: "qualified", value: 30000, carried: 60 },
  ],
  follow_ups: {
    overdue: 1,
    upcoming: 1,
    items: [
      {
        id: 1,
        description: "Call the supplier",
        follow_up_date: "2026-11-15",
        overdue: false,
        about: { kind: "deal", id: 7, name: "Annual support" },
      },
      {
        id: 2,
        description: "Send the quote",
        follow_up_date: "2026-11-10",
        overdue: true,
        about: { kind: "contact", id: 4, name: "Sam Carter" },
      },
    ],
  },
  recent: RECENT,
};

const EMPTY: Figures = {
  ...DASHBOARD,
  overdue_follow_ups: 0,
  late_deals: 0,
  revenue_this_month: 0,
  revenue_last_month: 0,
  deals_won_this_month: 0,
  deals_won_last_month: 0,
  months: months([], []),
  funnel: [{ stage: "new", value: 0, carried: null }],
  follow_ups: { overdue: 0, upcoming: 0, items: [] },
  recent: [],
};

describe("the dashboard", () => {
  it("shows the month's figures and a summary of what needs attention", async () => {
    mockApi({ "GET /dashboard": DASHBOARD });
    renderApp(<Dashboard />);

    expect((await screen.findByTestId("summary")).textContent).toBe("2 follow-ups overdue and 1 deal running late.");
    expect(screen.getByRole("heading", { level: 1, name: "Dashboard" })).toBeTruthy();
    expect(screen.getByText("Revenue won in November")).toBeTruthy();
    expect(screen.getByTestId("revenue-this-month").textContent).toBe("$5,000");
    expect(screen.getByTestId("revenue-last-month").textContent).toBe("October $2,500");
    expect(screen.getByTestId("deals-this-month").textContent).toBe("2");
    expect(screen.getByTestId("deals-last-month").textContent).toBe("October 1");
    expect(screen.getByText("Deals won in November")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Revenue won" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Deals won" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Sales funnel" })).toBeTruthy();
    expect(screen.getByRole("img", { name: /Revenue won per month/ })).toBeTruthy();
    expect(screen.getByRole("img", { name: /Deals won per month/ })).toBeTruthy();
    expect(screen.getByRole("img", { name: /Sales funnel/ })).toBeTruthy();
  });

  it("shows the open pipeline, expected revenue and its share of the total", async () => {
    mockApi({ "GET /dashboard": DASHBOARD });
    renderApp(<Dashboard />);
    await screen.findByTestId("summary");

    const pipeline = within(screen.getByRole("region", { name: "Open pipeline" }));
    const expected = within(pipeline.getByText("Expected revenue").closest("a") as HTMLElement);
    expect(pipeline.getByText("$50,000")).toBeTruthy();
    expect(pipeline.getByText("3 open deals")).toBeTruthy();
    expect(expected.getByText("$20,000")).toBeTruthy();
    expect(pipeline.getByText("40% of open pipeline")).toBeTruthy();
    expect(pipeline.getByTestId("band-new").textContent).toContain("1 deal");
    expect(pipeline.getByTestId("band-qualified").textContent).toContain("2 deals");
    expect(pipeline.getByRole("link", { name: "Open the pipeline" }).getAttribute("href")).toBe("/pipeline");
  });

  it("lists follow-ups with their due dates and where they belong", async () => {
    mockApi({ "GET /dashboard": DASHBOARD });
    renderApp(<Dashboard />);
    await screen.findByTestId("summary");

    expect(screen.getByTestId("follow-up-counts").textContent).toBe("1 overdue, 1 upcoming");
    expect(screen.getAllByTestId("follow-up")).toHaveLength(2);
    const supplier = screen.getByText("Call the supplier").closest("li") as HTMLElement;
    expect(within(supplier).getByText("Today")).toBeTruthy();
    expect(within(supplier).getByRole("link", { name: "Annual support" }).getAttribute("href")).toBe("/deals/7");
    const quote = screen.getByText("Send the quote").closest("li") as HTMLElement;
    expect(within(quote).getByText("Nov 10")).toBeTruthy();
    expect(within(quote).getByText("Overdue")).toBeTruthy();
    expect(within(quote).getByRole("link", { name: "Sam Carter" }).getAttribute("href")).toBe("/contacts/4");
  });

  it("lists recent activity with its type, time and record", async () => {
    mockApi({ "GET /dashboard": DASHBOARD });
    renderApp(<Dashboard />);
    await screen.findByTestId("summary");

    expect(screen.getAllByTestId("recent-entry")).toHaveLength(2);
    const call = screen.getByText("Called about the renewal").closest("li") as HTMLElement;
    expect(within(call).getByRole("link", { name: "Annual support" }).getAttribute("href")).toBe("/deals/7");
    const moved = screen.getByText("Moved from Proposal to Negotiation").closest("li") as HTMLElement;
    expect(within(moved).getByRole("link", { name: "Sam Carter" }).getAttribute("href")).toBe("/contacts/4");
  });

  it("ticks a follow-up and saves it", async () => {
    const calls = mockApi({
      "GET /dashboard": DASHBOARD,
      "PATCH /activities/1": { id: 1 },
    });
    renderApp(<Dashboard />);
    await screen.findByTestId("summary");

    await user().click(screen.getByRole("checkbox", { name: "Mark Call the supplier done" }));

    const patch = () => calls.find((call) => call.method === "PATCH");
    await waitFor(() => expect(patch()).toBeDefined());
    expect(patch()?.path).toBe("/activities/1");
    expect(patch()?.body).toEqual({ follow_up_done: true });
  });

  it("says each chart will fill in when there's nothing to show yet", async () => {
    mockApi({ "GET /dashboard": EMPTY });
    renderApp(<Dashboard />);
    await screen.findByTestId("summary");

    expect(screen.getByTestId("summary").textContent).toBe("No follow-ups overdue and no deals running late.");
    expect(screen.getByText("Revenue will show here once you've won a deal.")).toBeTruthy();
    expect(screen.getByText("Wins will show here month by month.")).toBeTruthy();
    expect(screen.getByText("Deals will show here once you've added some.")).toBeTruthy();
    expect(screen.getByText("No follow-ups due.")).toBeTruthy();
    expect(screen.getByText("Nothing has happened yet.")).toBeTruthy();
  });

  it("counts a single follow-up and several late deals in the summary", async () => {
    mockApi({ "GET /dashboard": { ...EMPTY, overdue_follow_ups: 1, late_deals: 2 } });
    renderApp(<Dashboard />);

    expect((await screen.findByTestId("summary")).textContent).toBe("1 follow-up overdue and 2 deals running late.");
  });

  it("says so when the figures can't be read, and can try again", async () => {
    let broken = true;
    mockApi({
      "GET /dashboard": () =>
        broken ? { status: 500, body: { detail: "Something went wrong." } } : { body: DASHBOARD },
    });
    renderApp(<Dashboard />);

    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    broken = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByTestId("summary")).toBeTruthy();
  });
});
