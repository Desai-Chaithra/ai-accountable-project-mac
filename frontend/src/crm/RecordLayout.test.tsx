import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { user } from "../test-utils";
import { Detail, LinkedList, NONE, RecordColumns, RecordHeader, SidePanel } from "./RecordLayout";

function show(element: ReactNode) {
  return render(<MemoryRouter>{element}</MemoryRouter>);
}

describe("RecordHeader", () => {
  it("shows the title, chips and actions", () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    show(<RecordHeader title="Annual support" chips={<span>Chip</span>} onEdit={onEdit} onDelete={onDelete} />);
    expect(screen.getByRole("heading", { level: 1, name: "Annual support" })).toBeTruthy();
    expect(screen.getByText("Chip")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Edit" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
  });

  it("calls back on edit and delete", async () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    show(<RecordHeader title="Annual support" onEdit={onEdit} onDelete={onDelete} />);
    await user().click(screen.getByRole("button", { name: "Edit" }));
    await user().click(screen.getByRole("button", { name: "Delete" }));
    expect(onEdit).toHaveBeenCalledOnce();
    expect(onDelete).toHaveBeenCalledOnce();
  });
});

describe("RecordColumns", () => {
  it("puts the side beside the main content", () => {
    show(
      <RecordColumns side={<p>Side content</p>}>
        <p>Main content</p>
      </RecordColumns>,
    );
    expect(screen.getByText("Side content")).toBeTruthy();
    expect(screen.getByText("Main content")).toBeTruthy();
  });
});

describe("SidePanel", () => {
  it("names the panel, shows an action and its content", () => {
    show(
      <SidePanel title="Details" action={<button type="button">Change</button>}>
        <p>Panel body</p>
      </SidePanel>,
    );
    const panel = screen.getByRole("region", { name: "Details" });
    expect(within(panel).getByRole("heading", { level: 2, name: "Details" })).toBeTruthy();
    expect(within(panel).getByRole("button", { name: "Change" })).toBeTruthy();
    expect(within(panel).getByText("Panel body")).toBeTruthy();
  });

  it("works without an action", () => {
    show(
      <SidePanel title="Details">
        <p>Panel body</p>
      </SidePanel>,
    );
    expect(screen.getByRole("region", { name: "Details" })).toBeTruthy();
  });
});

describe("Detail", () => {
  it("shows its label and value", () => {
    show(
      <dl>
        <Detail label="Value">$48,000</Detail>
      </dl>,
    );
    expect(screen.getByText("Value")).toBeTruthy();
    expect(screen.getByText("$48,000")).toBeTruthy();
  });
});

describe("LinkedList", () => {
  const items = [
    { key: 1, to: "/contacts/11", name: "Sam Carter", hint: "Harbor & Pine", end: <span>Lead</span> },
    { key: 2, to: "/contacts/12", name: "Elena Petrova" },
  ];

  it("links each item, with an optional hint and ending", () => {
    show(<LinkedList items={items} empty="Nothing linked." />);
    expect(screen.getByRole("link", { name: "Sam Carter" }).getAttribute("href")).toBe("/contacts/11");
    expect(screen.getByText("Harbor & Pine")).toBeTruthy();
    expect(screen.getByText("Lead")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Elena Petrova" }).getAttribute("href")).toBe("/contacts/12");
  });

  it("says when there is nothing to list", () => {
    show(<LinkedList items={[]} empty="Nothing linked." />);
    expect(screen.getByText("Nothing linked.")).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });
});

describe("NONE", () => {
  it("says None", () => {
    show(<p>{NONE}</p>);
    expect(screen.getByText("None")).toBeTruthy();
  });
});
