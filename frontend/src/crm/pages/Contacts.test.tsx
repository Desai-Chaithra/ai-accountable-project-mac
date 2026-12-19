import { act, screen, within } from "@testing-library/react";
import { Navigate } from "react-router";
import { describe, expect, it, vi } from "vitest";

import type { ContactRow } from "../queries";
import { mockApi, renderApp, user } from "../../test-utils";
import { Contacts } from "./Contacts";

const CONTACTS: ContactRow[] = [
  {
    id: 1,
    name: "Ada Lovelace",
    email: "ada@harbor.test",
    phone: "555-0101",
    job_title: "CTO",
    organization_id: 1,
    organization_name: "Harbor & Pine",
    status: "customer",
    last_activity: "2026-11-01",
  },
  {
    id: 2,
    name: "Ben Ortiz",
    email: null,
    phone: null,
    job_title: null,
    organization_id: null,
    organization_name: null,
    status: "lead",
    last_activity: null,
  },
  {
    id: 3,
    name: "Cara Singh",
    email: "cara@lantern.test",
    phone: "555-0103",
    job_title: "Manager",
    organization_id: 2,
    organization_name: "Lantern Hotels",
    status: "qualified",
    last_activity: "2026-11-10",
  },
];

const ORGANIZATIONS = [
  { id: 1, name: "Harbor & Pine" },
  { id: 2, name: "Lantern Hotels" },
];

const READS = { "GET /contacts": CONTACTS, "GET /organizations": ORGANIZATIONS };

async function openAt(address: string) {
  mockApi(READS);
  renderApp(
    <>
      <Navigate to={address} replace />
      <Contacts />
    </>,
  );
  return screen.findByRole("link", { name: "Ben Ortiz" });
}

describe("the contacts list", () => {
  it("shows each contact with their organization, job, email, phone, status and last activity", async () => {
    mockApi(READS);
    renderApp(<Contacts />);

    const ada = await screen.findByRole("link", { name: "Ada Lovelace" });
    expect(ada.getAttribute("href")).toBe("/contacts/1");
    expect(screen.getByText("Harbor & Pine")).toBeTruthy();
    expect(screen.getByText("CTO")).toBeTruthy();
    expect(screen.getByText("ada@harbor.test")).toBeTruthy();
    expect(screen.getByText("555-0101")).toBeTruthy();
    const table = within(screen.getByRole("table"));
    expect(table.getByText("Customer")).toBeTruthy();
    expect(screen.getByText("Nov 1, 2026")).toBeTruthy();
    expect(table.getByText("None")).toBeTruthy();
    expect(table.getByText("Lead")).toBeTruthy();
  });

  it("sorts by name and shows the totals beside each filter", async () => {
    await openAt("/contacts");

    const names = screen
      .getAllByRole("row")
      .slice(1)
      .map((row) => within(row).getAllByRole("cell")[0].textContent);
    expect(names).toEqual(["Ada Lovelace", "Ben Ortiz", "Cara Singh"]);
    expect(screen.getByRole("button", { name: /All/ }).textContent).toContain("3");
    expect(screen.getByRole("button", { name: /Lead/ }).textContent).toContain("1");
    expect(screen.getByRole("button", { name: /Qualified/ }).textContent).toContain("1");
    expect(screen.getByRole("button", { name: /Customer/ }).textContent).toContain("1");
  });

  it("waits for the contacts rather than calling an unread list empty", async () => {
    let arrive = () => undefined as void;
    const held = new Promise<void>((resolve) => {
      arrive = resolve;
    });
    const calls = mockApi(READS);
    const answer = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      await held;
      return answer(url, init);
    });

    renderApp(<Contacts />);
    await act(async () => undefined);
    expect(calls.length).toBe(0);
    expect(screen.queryByText("No contacts yet. Add the first one.")).toBeNull();

    arrive();
    expect(await screen.findByRole("link", { name: "Ada Lovelace" })).toBeTruthy();
  });

  it("invites the first contact when there are none", async () => {
    mockApi({ ...READS, "GET /contacts": [] });
    renderApp(<Contacts />);

    expect(await screen.findByText("No contacts yet. Add the first one.")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Add contact" })).toHaveLength(2);
  });

  it("says so when the contacts can't be read, and can try again", async () => {
    let broken = true;
    mockApi({
      ...READS,
      "GET /contacts": () => (broken ? { status: 500, body: { detail: "Something went wrong." } } : { body: CONTACTS }),
    });
    renderApp(<Contacts />);

    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    expect(screen.queryByText("No contacts yet. Add the first one.")).toBeNull();

    broken = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "Ada Lovelace" })).toBeTruthy();
    expect(screen.queryByText("Couldn't load this.")).toBeNull();
  });

  it("narrows to one status from the address, with the chosen filter pressed", async () => {
    await openAt("/contacts?status=lead");

    expect(screen.queryByRole("link", { name: "Ada Lovelace" })).toBeNull();
    expect(screen.getByRole("link", { name: "Ben Ortiz" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Cara Singh" })).toBeNull();
    expect(screen.getByRole("button", { name: /Lead/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: /All/ }).getAttribute("aria-pressed")).toBe("false");
  });

  it("shows everyone again when the filter is cleared", async () => {
    await openAt("/contacts?status=lead");
    await user().click(screen.getByRole("button", { name: /All/ }));

    expect(await screen.findByRole("link", { name: "Ada Lovelace" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Cara Singh" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /All/ }).getAttribute("aria-pressed")).toBe("true");
  });

  it("opens the add, edit and delete dialogs for the right contact", async () => {
    mockApi({ ...READS, "GET /contacts/2/delete-impact": { deals: 0, activities: 0 } });
    renderApp(<Contacts />);
    await screen.findByRole("link", { name: "Ada Lovelace" });

    const add = screen.getByRole("button", { name: "Add contact" });
    await user().click(add);
    let dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading").textContent).toBe("Add contact");
    await user().click(within(dialog).getByRole("button", { name: "Cancel" }));

    await user().click(screen.getByRole("button", { name: "Edit Ben Ortiz" }));
    dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading").textContent).toBe("Edit contact");
    expect((within(dialog).getByLabelText("Name") as HTMLInputElement).value).toBe("Ben Ortiz");
    await user().click(within(dialog).getByRole("button", { name: "Cancel" }));

    await user().click(screen.getByRole("button", { name: "Delete Ben Ortiz" }));
    const confirm = await screen.findByRole("alertdialog");
    expect(within(confirm).getByRole("heading").textContent).toBe("Delete Ben Ortiz?");
  });
});
