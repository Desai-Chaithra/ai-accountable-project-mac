import { screen, within } from "@testing-library/react";
import { Navigate, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";

import { META, mockApi, renderApp, user } from "../../test-utils";
import type { Deal as DealRecord } from "../queries";
import { Deal } from "./Deal";

const DEAL: DealRecord = {
  id: 5,
  name: "Annual support",
  organization_id: 1,
  organization_name: "Harbor & Pine",
  main_contact_id: 11,
  main_contact_name: "Sam Carter",
  stage: "proposal",
  value: 36000,
  probability: 40,
  expected_revenue: 14400,
  close_date: "2999-01-01",
  position: 0,
};

const LOOKUPS = {
  "GET /meta": META,
  "GET /organizations": [{ id: 1, name: "Harbor & Pine" }],
  "GET /contacts": [{ id: 11, name: "Sam Carter" }],
};

const TIMELINE = { "GET /deals/5/timeline?limit=50&offset=0": { entries: [], total: 0 } };

function show(id: string, routes: Record<string, unknown>) {
  const calls = mockApi(routes);
  renderApp(
    <Routes>
      <Route path="/" element={<Navigate to={`/deals/${id}`} replace />} />
      <Route path="/deals/:id" element={<Deal />} />
    </Routes>,
  );
  return calls;
}

describe("a deal", () => {
  it("shows its stage, figures, close date, organization and main contact", async () => {
    show("5", { ...LOOKUPS, ...TIMELINE, "GET /deals/5": DEAL });

    expect(await screen.findByRole("heading", { level: 1, name: "Annual support" })).toBeTruthy();
    expect(screen.getByText("Proposal")).toBeTruthy();
    expect(screen.queryByText("Late")).toBeNull();
    expect(screen.getByText("$36,000")).toBeTruthy();
    expect(screen.getByText("40%")).toBeTruthy();
    expect(screen.getByText("$14,400")).toBeTruthy();
    expect(screen.getByText("Jan 1, 2999")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Harbor & Pine" }).getAttribute("href")).toBe("/organizations/1");
    expect(screen.getByRole("link", { name: "Sam Carter" }).getAttribute("href")).toBe("/contacts/11");
    expect(await screen.findByText("Nothing logged yet.")).toBeTruthy();
    expect(document.title).toBe("Annual support | Accountable");
  });

  it("marks an open deal past its close date as late", async () => {
    show("5", { ...TIMELINE, "GET /deals/5": { ...DEAL, close_date: "2020-01-01" } });

    await screen.findByRole("heading", { level: 1, name: "Annual support" });
    expect(screen.getByText("Late")).toBeTruthy();
    expect(screen.getByText("Jan 1, 2020")).toBeTruthy();
  });

  it("leaves out expected revenue once a deal is won", async () => {
    show("5", { ...TIMELINE, "GET /deals/5": { ...DEAL, stage: "won", probability: 100 } });

    await screen.findByRole("heading", { level: 1, name: "Annual support" });
    expect(screen.getByText("Won")).toBeTruthy();
    expect(screen.queryByText("Expected revenue")).toBeNull();
  });

  it("shows None for an organization and main contact left blank", async () => {
    show("5", {
      ...TIMELINE,
      "GET /deals/5": {
        ...DEAL,
        organization_id: null,
        organization_name: null,
        main_contact_id: null,
        main_contact_name: null,
      },
    });

    await screen.findByRole("heading", { level: 1, name: "Annual support" });
    expect(screen.getAllByText("None")).toHaveLength(2);
  });

  it("says the deal no longer exists when the address has no usable id", () => {
    const calls = show("5x", {});

    expect(screen.getByRole("heading", { level: 1, name: "This deal no longer exists" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Deals" }).getAttribute("href")).toBe("/deals");
    expect(calls).toHaveLength(0);
  });

  it("says the deal no longer exists when the backend has none", async () => {
    show("5", { "GET /deals/5": () => ({ status: 404, body: { detail: "That deal no longer exists." } }) });

    expect(await screen.findByRole("heading", { level: 1, name: "This deal no longer exists" })).toBeTruthy();
  });

  it("says so when the deal can't be read, and can try again", async () => {
    let broken = true;
    show("5", {
      ...LOOKUPS,
      ...TIMELINE,
      "GET /deals/5": () => (broken ? { status: 500, body: { detail: "Something went wrong." } } : { body: DEAL }),
    });

    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    broken = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Annual support" })).toBeTruthy();
  });

  it("opens the edit and delete dialogs", async () => {
    show("5", {
      ...LOOKUPS,
      ...TIMELINE,
      "GET /deals/5": DEAL,
      "GET /deals/5/delete-impact": { activities: 1, stage_changes: 2, won: false, value: 36000 },
    });
    await screen.findByRole("heading", { level: 1, name: "Annual support" });

    await user().click(screen.getByRole("button", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading").textContent).toBe("Edit deal");
    expect((within(dialog).getByLabelText("Name") as HTMLInputElement).value).toBe("Annual support");
    await user().click(within(dialog).getByRole("button", { name: "Cancel" }));

    await user().click(screen.getByRole("button", { name: "Delete" }));
    const confirm = await screen.findByRole("alertdialog");
    expect(within(confirm).getByRole("heading").textContent).toBe("Delete Annual support?");
  });
});
