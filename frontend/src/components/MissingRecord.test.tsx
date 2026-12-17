import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderApp } from "../test-utils";
import { MissingRecord } from "./MissingRecord";

describe("MissingRecord", () => {
  it("says the record has gone and offers a way back to the list", () => {
    renderApp(<MissingRecord word="deal" to="/deals" section="Deals" />);

    expect(screen.getByRole("heading", { level: 1, name: "This deal no longer exists" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Deals" }).getAttribute("href")).toBe("/deals");
    expect(document.title).toBe("This deal no longer exists | Accountable");
  });

  it("names the thing that's missing", () => {
    renderApp(<MissingRecord word="page" to="/" section="Dashboard" />);

    expect(screen.getByRole("heading", { level: 1, name: "This page no longer exists" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Dashboard" }).getAttribute("href")).toBe("/");
  });
});
