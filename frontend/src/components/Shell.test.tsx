import { act, screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { CONNECTION_MESSAGE, api } from "../lib/api";
import { formatDate, todayIso } from "../lib/dates";
import { META, mockApi, renderApp, user } from "../test-utils";
import { Shell } from "./Shell";

function renderShell() {
  renderApp(
    <Routes>
      <Route element={<Shell />}>
        <Route path="/" element={<p>Dashboard page</p>} />
        <Route path="/organizations" element={<p>Organizations page</p>} />
      </Route>
    </Routes>,
  );
}

describe("Shell", () => {
  it("shows the app's name, every section, today's date and the page inside it", () => {
    renderShell();

    expect(screen.getByText("Accountable")).toBeTruthy();
    const nav = screen.getByRole("navigation", { name: "Sections" });
    expect(nav).toBeTruthy();
    const sections = [
      ["Dashboard", "/"],
      ["Organizations", "/organizations"],
      ["Contacts", "/contacts"],
      ["Deals", "/deals"],
      ["Pipeline", "/pipeline"],
    ];
    for (const [name, href] of sections) {
      expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(href);
    }
    expect(screen.getByText(formatDate(todayIso()))).toBeTruthy();
    expect(screen.getByText("Dashboard page")).toBeTruthy();
  });

  it("marks the section being shown, and changes it when another is chosen", async () => {
    renderShell();

    expect(screen.getByRole("link", { name: "Dashboard" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Organizations" }).getAttribute("aria-current")).toBeNull();

    await user().click(screen.getByRole("link", { name: "Organizations" }));

    expect(await screen.findByText("Organizations page")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Organizations" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Dashboard" }).getAttribute("aria-current")).toBeNull();
  });

  it("shows the connection message across the top when the backend can't be reached", async () => {
    mockApi({ "GET /meta": META });
    const reachable = globalThis.fetch;
    let down = true;
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (down) throw new TypeError("Failed to fetch");
      return reachable(url, init);
    });
    renderShell();

    await act(async () => {
      await api("/meta").catch(() => undefined);
    });

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(CONNECTION_MESSAGE);

    // Put the shared connection state back, so the rest of the suite is unaffected.
    down = false;
    await act(async () => {
      await api("/meta");
    });
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });
});
