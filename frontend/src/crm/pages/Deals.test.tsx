import { screen, within } from "@testing-library/react";
import { Navigate } from "react-router";
import { describe, expect, it } from "vitest";

import { META, mockApi, renderApp, user } from "../../test-utils";
import type { Deal } from "../queries";
import { Deals } from "./Deals";

const DEALS: Deal[] = [
  {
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
  },
  {
    id: 6,
    name: "Renewal",
    organization_id: null,
    organization_name: null,
    main_contact_id: null,
    main_contact_name: null,
    stage: "won",
    value: 12000,
    probability: 100,
    expected_revenue: 12000,
    close_date: "2026-01-01",
    position: 0,
  },
  {
    id: 7,
    name: "Pilot",
    organization_id: 2,
    organization_name: "Lantern Hotels",
    main_contact_id: 12,
    main_contact_name: "Cara Singh",
    stage: "new",
    value: 5000,
    probability: 5,
    expected_revenue: 250,
    close_date: "2020-01-01",
    position: 0,
  },
];

const LOOKUPS = {
  "GET /meta": META,
  "GET /organizations": [{ id: 1, name: "Harbor & Pine" }],
  "GET /contacts": [{ id: 11, name: "Sam Carter" }],
};

async function openAt(address: string) {
  mockApi({ "GET /deals": DEALS });
  renderApp(
    <>
      <Navigate to={address} replace />
      <Deals />
    </>,
  );
  return screen.findByRole("link", { name: "Renewal" });
}

describe("the deals list", () => {
  it("shows each deal's organization, contact, stage, figures and close date", async () => {
    mockApi({ "GET /deals": DEALS });
    renderApp(<Deals />);

    expect(await screen.findByRole("link", { name: "Annual support" })).toBeTruthy();
    expect(screen.getByText("Harbor & Pine")).toBeTruthy();
    expect(screen.getByText("Sam Carter")).toBeTruthy();
    expect(screen.getByText("$36,000")).toBeTruthy();
    expect(screen.getByText("40%")).toBeTruthy();
    expect(screen.getByText("$14,400")).toBeTruthy();
    expect(screen.getByText("Proposal")).toBeTruthy();
    expect(screen.getByText("Jan 1, 2999")).toBeTruthy();
    expect(screen.getByText("Won")).toBeTruthy();
    expect(screen.getByText("Late")).toBeTruthy();
  });

  it("sorts by close date, soonest first", async () => {
    await openAt("/deals");

    const names = screen
      .getAllByRole("row")
      .slice(1)
      .map((row) => within(row).getAllByRole("cell")[0].textContent);
    expect(names).toEqual(["Pilot", "Renewal", "Annual support"]);
  });

  it("invites the first deal when there are none", async () => {
    mockApi({ "GET /deals": [] });
    renderApp(<Deals />);

    expect(await screen.findByText("No deals yet. Add the first one.")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Add deal" })).toHaveLength(2);
  });

  it("says so when the deals can't be read, and can try again", async () => {
    let broken = true;
    mockApi({
      "GET /deals": () => (broken ? { status: 500, body: { detail: "Something went wrong." } } : { body: DEALS }),
    });
    renderApp(<Deals />);

    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    broken = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("link", { name: "Annual support" })).toBeTruthy();
  });

  it("narrows to the stage named in the address, and can show every stage again", async () => {
    await openAt("/deals?stage=won");

    expect(screen.queryByRole("link", { name: "Annual support" })).toBeNull();
    expect(screen.getByRole("link", { name: "Renewal" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Pilot" })).toBeNull();

    await user().click(screen.getByRole("button", { name: "Show every stage" }));

    expect(await screen.findByRole("link", { name: "Annual support" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Pilot" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Show every stage" })).toBeNull();
  });

  it("opens the add, edit and delete dialogs for the right deal", async () => {
    mockApi({ ...LOOKUPS, "GET /deals": DEALS, "GET /deals/7/delete-impact": { activities: 1, stage_changes: 2 } });
    renderApp(<Deals />);
    await screen.findByRole("link", { name: "Annual support" });

    await user().click(screen.getByRole("button", { name: "Add deal" }));
    let dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading").textContent).toBe("Add deal");
    await user().click(within(dialog).getByRole("button", { name: "Cancel" }));

    await user().click(screen.getByRole("button", { name: "Edit Pilot" }));
    dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading").textContent).toBe("Edit deal");
    expect((within(dialog).getByLabelText("Name") as HTMLInputElement).value).toBe("Pilot");
    await user().click(within(dialog).getByRole("button", { name: "Cancel" }));

    await user().click(screen.getByRole("button", { name: "Delete Pilot" }));
    const confirm = await screen.findByRole("alertdialog");
    expect(within(confirm).getByRole("heading").textContent).toBe("Delete Pilot?");
  });
});
