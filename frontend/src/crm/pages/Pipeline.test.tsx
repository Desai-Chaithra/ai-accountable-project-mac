import { act, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { META, mockApi, renderApp, user } from "../../test-utils";
import type { Deal } from "../queries";
import { Pipeline } from "./Pipeline";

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

describe("the pipeline", () => {
  it("shows a column for every stage, with the open pipeline and expected revenue", async () => {
    mockApi({ "GET /deals": DEALS });
    renderApp(<Pipeline />);

    expect(await screen.findByTestId("board-value")).toBeTruthy();
    expect(screen.getByTestId("board-value").textContent).toBe("$41,000");
    expect(screen.getByTestId("board-expected").textContent).toBe("$14,650");

    for (const stage of ["new", "qualified", "proposal", "negotiation", "won", "lost"]) {
      expect(screen.getByTestId(`column-${stage}`)).toBeTruthy();
    }
    const fresh = within(screen.getByTestId("column-new"));
    expect(fresh.getByTestId("column-count").textContent).toBe("1");
    expect(fresh.getByTestId("column-value").textContent).toBe("$5,000");
    expect(fresh.getByTestId("column-expected").textContent).toBe("Expected $250");
    expect(fresh.getByRole("button", { name: "Add deal to New" })).toBeTruthy();

    const won = within(screen.getByTestId("column-won"));
    expect(won.getByTestId("column-count").textContent).toBe("1");
    expect(won.queryByTestId("column-expected")).toBeNull();
  });

  it("shows each deal as a card that opens it", async () => {
    mockApi({ "GET /deals": DEALS });
    renderApp(<Pipeline />);
    await screen.findByTestId("board-value");

    expect(screen.getAllByTestId("deal-card")).toHaveLength(3);
    const card = screen.getByText("Annual support").closest("a");
    expect(card?.getAttribute("href")).toBe("/deals/5");
    expect(within(card as HTMLElement).getByText("$36,000")).toBeTruthy();
    const late = screen.getByText("Pilot").closest("a");
    expect(within(late as HTMLElement).getByText("Late")).toBeTruthy();
  });

  it("says when there are no deals yet", async () => {
    mockApi({ "GET /deals": [] });
    renderApp(<Pipeline />);

    expect(await screen.findByText("No deals yet. Add the first one.")).toBeTruthy();
    expect(screen.queryAllByTestId("deal-card")).toHaveLength(0);
  });

  it("leaves the totals off until the deals arrive", async () => {
    let arrive = () => undefined as void;
    const held = new Promise<void>((resolve) => {
      arrive = resolve;
    });
    const calls = mockApi({ "GET /deals": DEALS });
    const answer = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      await held;
      return answer(url, init);
    });

    renderApp(<Pipeline />);
    await act(async () => undefined);
    expect(calls).toHaveLength(0);
    expect(screen.queryByTestId("board-value")).toBeNull();

    arrive();
    expect((await screen.findByTestId("board-value")).textContent).toBe("$41,000");
  });

  it("says so when the board can't be read, and can try again", async () => {
    let broken = true;
    mockApi({
      "GET /deals": () => (broken ? { status: 500, body: { detail: "Something went wrong." } } : { body: DEALS }),
    });
    renderApp(<Pipeline />);

    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    broken = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));

    expect((await screen.findByTestId("board-value")).textContent).toBe("$41,000");
  });

  it("opens the add deal dialog in the stage whose button was pressed", async () => {
    mockApi({ ...LOOKUPS, "GET /deals": DEALS });
    renderApp(<Pipeline />);
    await screen.findByTestId("board-value");

    await user().click(screen.getByRole("button", { name: "Add deal to Negotiation" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading").textContent).toBe("Add deal");
    expect((within(dialog).getByLabelText("Stage") as HTMLSelectElement).value).toBe("negotiation");
  });
});
