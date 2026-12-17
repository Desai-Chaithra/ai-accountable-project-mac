import { screen, within } from "@testing-library/react";
import { Navigate, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";

import { META, mockApi, renderApp, user } from "../../test-utils";
import type { ContactDetail } from "../queries";
import { Contact } from "./Contact";

const CONTACT: ContactDetail = {
  id: 4,
  name: "Sam Carter",
  email: "sam@harbor.test",
  phone: "555-0100",
  job_title: "Buyer",
  organization_id: 1,
  organization_name: "Harbor & Pine",
  status: "customer",
  deals: [{ id: 5, name: "Annual support", stage: "proposal", value: 36000, close_date: "2026-12-18" }],
};

const BARE_CONTACT: ContactDetail = {
  id: 4,
  name: "Sam Carter",
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: "lead",
  deals: [],
};

const LOOKUPS = {
  "GET /meta": META,
  "GET /organizations": [{ id: 1, name: "Harbor & Pine" }],
  "GET /contacts": [{ id: 4, name: "Sam Carter" }],
};

const TIMELINE = { "GET /contacts/4/timeline?limit=50&offset=0": { entries: [], total: 0 } };

function show(id: string, routes: Record<string, unknown>) {
  const calls = mockApi(routes);
  renderApp(
    <Routes>
      <Route path="/" element={<Navigate to={`/contacts/${id}`} replace />} />
      <Route path="/contacts/:id" element={<Contact />} />
    </Routes>,
  );
  return calls;
}

describe("a contact", () => {
  it("shows their details, organization and deals", async () => {
    show("4", { ...LOOKUPS, ...TIMELINE, "GET /contacts/4": CONTACT });

    expect(await screen.findByRole("heading", { level: 1, name: "Sam Carter" })).toBeTruthy();
    expect(screen.getByText("Customer")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Harbor & Pine" }).getAttribute("href")).toBe("/organizations/1");
    expect(screen.getByRole("link", { name: "sam@harbor.test" }).getAttribute("href")).toBe("mailto:sam@harbor.test");
    expect(screen.getByText("555-0100")).toBeTruthy();
    expect(screen.getByText("Buyer")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Annual support" }).getAttribute("href")).toBe("/deals/5");
    expect(screen.getByText("$36,000")).toBeTruthy();
    expect(screen.getByText("Proposal")).toBeTruthy();
    expect(await screen.findByText("Nothing logged yet.")).toBeTruthy();
    expect(document.title).toBe("Sam Carter | Accountable");
  });

  it("shows None for what's left blank, and invites a first deal", async () => {
    show("4", { ...TIMELINE, "GET /contacts/4": BARE_CONTACT });

    await screen.findByRole("heading", { level: 1, name: "Sam Carter" });
    expect(screen.getAllByText("None")).toHaveLength(4);
    expect(screen.getByText("No deals yet.")).toBeTruthy();
  });

  it("says the contact no longer exists when the address has no usable id", () => {
    const calls = show("not-a-number", {});

    expect(screen.getByRole("heading", { level: 1, name: "This contact no longer exists" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Contacts" }).getAttribute("href")).toBe("/contacts");
    expect(calls).toHaveLength(0);
  });

  it("says the contact no longer exists when the backend has none", async () => {
    show("4", {
      "GET /contacts/4": () => ({ status: 404, body: { detail: "That contact no longer exists." } }),
    });

    expect(await screen.findByRole("heading", { level: 1, name: "This contact no longer exists" })).toBeTruthy();
  });

  it("says so when the contact can't be read, and can try again", async () => {
    let broken = true;
    show("4", {
      ...LOOKUPS,
      ...TIMELINE,
      "GET /contacts/4": () =>
        broken ? { status: 500, body: { detail: "Something went wrong." } } : { body: CONTACT },
    });

    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();

    broken = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Sam Carter" })).toBeTruthy();
  });

  it("opens the edit, delete and add deal dialogs", async () => {
    show("4", {
      ...LOOKUPS,
      ...TIMELINE,
      "GET /contacts/4": CONTACT,
      "GET /contacts/4/delete-impact": { deals: 1, activities: 3 },
    });
    await screen.findByRole("heading", { level: 1, name: "Sam Carter" });

    await user().click(screen.getByRole("button", { name: "Edit" }));
    let dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading").textContent).toBe("Edit contact");
    await user().click(within(dialog).getByRole("button", { name: "Cancel" }));

    await user().click(screen.getByRole("button", { name: "Add deal" }));
    dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading").textContent).toBe("Add deal");
    await user().click(within(dialog).getByRole("button", { name: "Cancel" }));

    await user().click(screen.getByRole("button", { name: "Delete" }));
    const confirm = await screen.findByRole("alertdialog");
    expect(within(confirm).getByRole("heading").textContent).toBe("Delete Sam Carter?");
  });
});
