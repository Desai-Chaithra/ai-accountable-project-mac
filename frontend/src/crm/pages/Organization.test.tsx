import { screen, within } from "@testing-library/react";
import { Navigate, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";

import { META, mockApi, renderApp, user } from "../../test-utils";
import type { OrganizationDetail } from "../queries";
import { Organization } from "./Organization";

const ORGANIZATION: OrganizationDetail = {
  id: 1,
  name: "Harbor & Pine",
  website: "https://harbor.test",
  industry: "Shipping",
  notes: "Key account.\nRenews in May.",
  contacts: [{ id: 11, name: "Sam Carter", job_title: "Buyer", status: "customer" }],
  deals: [{ id: 5, name: "Annual support", stage: "proposal", value: 36000, close_date: "2026-12-18" }],
};

const BARE: OrganizationDetail = {
  id: 1,
  name: "Harbor & Pine",
  website: null,
  industry: null,
  notes: null,
  contacts: [],
  deals: [],
};

const LOOKUPS = {
  "GET /meta": META,
  "GET /organizations": [{ id: 1, name: "Harbor & Pine" }],
  "GET /contacts": [{ id: 11, name: "Sam Carter" }],
};

const TIMELINE = { "GET /organizations/1/timeline?limit=50&offset=0": { entries: [], total: 0 } };

function show(id: string, routes: Record<string, unknown>) {
  const calls = mockApi(routes);
  renderApp(
    <Routes>
      <Route path="/" element={<Navigate to={`/organizations/${id}`} replace />} />
      <Route path="/organizations/:id" element={<Organization />} />
    </Routes>,
  );
  return calls;
}

describe("an organization", () => {
  it("shows its details, notes, contacts and deals", async () => {
    show("1", { ...LOOKUPS, ...TIMELINE, "GET /organizations/1": ORGANIZATION });

    expect(await screen.findByRole("heading", { level: 1, name: "Harbor & Pine" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "harbor.test" }).getAttribute("href")).toBe("https://harbor.test");
    expect(screen.getByText("Shipping")).toBeTruthy();
    expect(screen.getByText(/Key account/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Sam Carter" }).getAttribute("href")).toBe("/contacts/11");
    expect(screen.getByText("Buyer")).toBeTruthy();
    expect(screen.getByText("Customer")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Annual support" }).getAttribute("href")).toBe("/deals/5");
    expect(screen.getByText("$36,000")).toBeTruthy();
    expect(screen.getByText("Proposal")).toBeTruthy();
    expect(await screen.findByText("Nothing has happened here yet.")).toBeTruthy();
    expect(document.title).toBe("Harbor & Pine | Accountable");
  });

  it("shows None for what's left blank, and invites a first contact and deal", async () => {
    show("1", { ...TIMELINE, "GET /organizations/1": BARE });

    await screen.findByRole("heading", { level: 1, name: "Harbor & Pine" });
    expect(screen.getAllByText("None")).toHaveLength(2);
    expect(screen.getByText("No contacts yet.")).toBeTruthy();
    expect(screen.getByText("No deals yet.")).toBeTruthy();
  });

  it("says the organization no longer exists when the address has no usable id", () => {
    const calls = show("zero", {});

    expect(screen.getByRole("heading", { level: 1, name: "This organization no longer exists" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Organizations" }).getAttribute("href")).toBe("/organizations");
    expect(calls).toHaveLength(0);
  });

  it("says the organization no longer exists when the backend has none", async () => {
    show("1", {
      "GET /organizations/1": () => ({ status: 404, body: { detail: "That organization no longer exists." } }),
    });

    expect(await screen.findByRole("heading", { level: 1, name: "This organization no longer exists" })).toBeTruthy();
  });

  it("says so when the organization can't be read, and can try again", async () => {
    let broken = true;
    show("1", {
      ...LOOKUPS,
      ...TIMELINE,
      "GET /organizations/1": () =>
        broken ? { status: 500, body: { detail: "Something went wrong." } } : { body: ORGANIZATION },
    });

    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    broken = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Harbor & Pine" })).toBeTruthy();
  });

  it("opens the edit, delete, add contact and add deal dialogs", async () => {
    show("1", {
      ...LOOKUPS,
      ...TIMELINE,
      "GET /organizations/1": ORGANIZATION,
      "GET /organizations/1/delete-impact": { contacts: 1, deals: 1 },
    });
    await screen.findByRole("heading", { level: 1, name: "Harbor & Pine" });

    await user().click(screen.getByRole("button", { name: "Edit" }));
    let dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading").textContent).toBe("Edit organization");
    await user().click(within(dialog).getByRole("button", { name: "Cancel" }));

    await user().click(screen.getByRole("button", { name: "Add contact" }));
    dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading").textContent).toBe("Add contact");
    await user().click(within(dialog).getByRole("button", { name: "Cancel" }));

    await user().click(screen.getByRole("button", { name: "Add deal" }));
    dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading").textContent).toBe("Add deal");
    await user().click(within(dialog).getByRole("button", { name: "Cancel" }));

    await user().click(screen.getByRole("button", { name: "Delete" }));
    const confirm = await screen.findByRole("alertdialog");
    expect(within(confirm).getByRole("heading").textContent).toBe("Delete Harbor & Pine?");
  });
});
