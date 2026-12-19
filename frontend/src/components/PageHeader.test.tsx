import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderApp } from "../test-utils";
import { PageHeader } from "./PageHeader";

describe("PageHeader", () => {
  it("shows the title as the page's heading and in the tab's title", () => {
    renderApp(
      <PageHeader title="Contacts">
        <button type="button">Add contact</button>
      </PageHeader>,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Contacts" })).toBeTruthy();
    expect(document.title).toBe("Contacts | Accountable");
    expect(screen.getByRole("button", { name: "Add contact" })).toBeTruthy();
  });

  it("can line its contents up on the baseline, for a page with a summary", () => {
    renderApp(
      <PageHeader title="Dashboard" baseline>
        <p>2 follow-ups overdue</p>
      </PageHeader>,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Dashboard" })).toBeTruthy();
    expect(screen.getByText("2 follow-ups overdue")).toBeTruthy();
    expect(document.title).toBe("Dashboard | Accountable");
  });
});
