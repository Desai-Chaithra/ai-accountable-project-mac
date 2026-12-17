import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ChartTooltip } from "./ChartTooltip";

describe("ChartTooltip", () => {
  it("leads with the value and follows with the label", () => {
    const { container } = render(<ChartTooltip value="$12,000" label="October" />);

    expect(screen.getByText("$12,000")).toBeTruthy();
    expect(screen.getByText("October")).toBeTruthy();
    // The value comes first in the markup, so a screen reader reaches it first too.
    expect(container.textContent).toBe("$12,000October");
  });

  it("renders rich content in either slot", () => {
    render(
      <ChartTooltip
        value={<strong data-testid="value">1 deal</strong>}
        label={<span data-testid="label">January so far</span>}
      />,
    );

    expect(screen.getByTestId("value").textContent).toBe("1 deal");
    expect(screen.getByTestId("label").textContent).toBe("January so far");
  });

  it("shows an empty value when there is nothing to report", () => {
    const { container } = render(<ChartTooltip value={null} label="" />);

    expect(container.textContent).toBe("");
  });
});
