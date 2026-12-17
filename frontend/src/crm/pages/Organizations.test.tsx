import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { mockApi, renderApp, user } from "../../test-utils";
import type { OrganizationRow } from "../queries";
import { Organizations } from "./Organizations";

const ORGANIZATIONS: OrganizationRow[] = [
  {
    id: 1,
    name: "Harbor & Pine",
    website: "https://harbor.test",
    industry: "Shipping",
    notes: null,
    contact_count: 2,
    open_deal_count: 1,
    open_value: 36000,
    last_activity: "2026-11-01",
  },
  {
    id: 2,
    name: "Lantern Hotels",
    website: null,
    industry: null,
    notes: null,
    contact_count: 0,
    open_deal_count: 0,
    open_value: 0,
    last_activity: null,
  },
];

describe("the organizations list", () => {
  it("shows each organization's details, counts and open value", async () => {
    mockApi({ "GET /organizations": ORGANIZATIONS });
    renderApp(<Organizations />);

    const harbor = await screen.findByRole("link", { name: "Harbor & Pine" });
    expect(harbor.getAttribute("href")).toBe("/organizations/1");
    expect(screen.getByRole("link", { name: "harbor.test" }).getAttribute("href")).toBe("https://harbor.test");
    expect(screen.getByText("Shipping")).toBeTruthy();
    const table = within(screen.getByRole("table"));
    expect(table.getByText("2")).toBeTruthy();
    expect(table.getByText("$36,000")).toBeTruthy();
    expect(table.getByText("Nov 1, 2026")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Lantern Hotels" })).toBeTruthy();
  });

  it("invites the first organization when there are none", async () => {
    mockApi({ "GET /organizations": [] });
    renderApp(<Organizations />);

    expect(await screen.findByText("No organizations yet. Add the first one.")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Add organization" })).toHaveLength(2);
  });

  it("says so when the organizations can't be read, and can try again", async () => {
    let broken = true;
    mockApi({
      "GET /organizations": () =>
        broken ? { status: 500, body: { detail: "Something went wrong." } } : { body: ORGANIZATIONS },
    });
    renderApp(<Organizations />);

    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    broken = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("link", { name: "Harbor & Pine" })).toBeTruthy();
  });

  it("opens the add, edit and delete dialogs for the right organization", async () => {
    mockApi({ "GET /organizations": ORGANIZATIONS, "GET /organizations/2/delete-impact": { contacts: 0, deals: 0 } });
    renderApp(<Organizations />);
    await screen.findByRole("link", { name: "Harbor & Pine" });

    await user().click(screen.getByRole("button", { name: "Add organization" }));
    let dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading").textContent).toBe("Add organization");
    await user().click(within(dialog).getByRole("button", { name: "Cancel" }));

    await user().click(screen.getByRole("button", { name: "Edit Lantern Hotels" }));
    dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading").textContent).toBe("Edit organization");
    expect((within(dialog).getByLabelText("Name") as HTMLInputElement).value).toBe("Lantern Hotels");
    await user().click(within(dialog).getByRole("button", { name: "Cancel" }));

    await user().click(screen.getByRole("button", { name: "Delete Lantern Hotels" }));
    const confirm = await screen.findByRole("alertdialog");
    expect(within(confirm).getByRole("heading").textContent).toBe("Delete Lantern Hotels?");
  });
});
