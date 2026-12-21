import { act, screen, waitFor, within } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CONNECTION_MESSAGE, api } from "../lib/api";
import { formatDate, todayIso } from "../lib/dates";
import { THEME_KEY } from "../lib/theme";
import { META, mockApi, renderApp, user } from "../test-utils";
import { Shell } from "./Shell";

const SECTIONS = [
  ["Dashboard", "/"],
  ["Organizations", "/organizations"],
  ["Contacts", "/contacts"],
  ["Deals", "/deals"],
  ["Pipeline", "/pipeline"],
] as const;

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

function renderShell() {
  renderApp(
    <Routes>
      <Route element={<Shell />}>
        <Route path="/" element={<p>Dashboard page</p>} />
        <Route path="/organizations" element={<p>Organizations page</p>} />
        <Route path="/contacts" element={<p>Contacts page</p>} />
        <Route path="/deals" element={<p>Deals page</p>} />
        <Route path="/pipeline" element={<p>Pipeline page</p>} />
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
    for (const [name, href] of SECTIONS) {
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

  it("shows a Dark mode switch in the top bar, off by default", () => {
    renderShell();

    const header = screen.getByRole("banner");
    const toggle = within(header).getByRole("switch", { name: "Dark mode" });
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("turns dark mode on, sets the document theme and stores the choice", async () => {
    renderShell();
    const toggle = screen.getByRole("switch", { name: "Dark mode" });

    await user().click(toggle);

    expect(toggle.getAttribute("aria-checked")).toBe("true");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");

    await user().click(toggle);

    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
  });

  it("starts dark when the stored choice is dark", () => {
    localStorage.setItem(THEME_KEY, "dark");

    renderShell();

    const toggle = screen.getByRole("switch", { name: "Dark mode" });
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("keeps the switch in the top bar on every section", async () => {
    renderShell();

    for (const [name] of SECTIONS) {
      await user().click(screen.getByRole("link", { name }));
      expect(await screen.findByText(`${name} page`)).toBeTruthy();
      const header = screen.getByRole("banner");
      expect(within(header).getByRole("switch", { name: "Dark mode" })).toBeTruthy();
    }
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
