import { describe, expect, it } from "vitest";

import {
  centsToInput,
  compactMoney,
  daysBetween,
  inputToCents,
  longDate,
  money,
  monthLabel,
  relativeDay,
  shortDate,
  initials,
  websiteHref,
} from "./format";

describe("money", () => {
  it("formats whole dollars", () => {
    expect(money(0)).toBe("$0");
    expect(money(500_000)).toBe("$5,000");
    expect(money(12_000_000)).toBe("$120,000");
  });

  it("keeps the sign in front of the dollar mark", () => {
    expect(money(-500_000)).toBe("-$5,000");
  });

  it("rounds cents to the nearest dollar", () => {
    expect(money(499)).toBe("$5");
    expect(money(494)).toBe("$5");
    expect(money(4949)).toBe("$49");
  });

  it("treats missing values as zero rather than NaN", () => {
    expect(money(0)).toBe("$0");
  });
});

describe("compactMoney", () => {
  it("shortens millions and thousands", () => {
    expect(compactMoney(111_500_000)).toBe("$1.1M");
    expect(compactMoney(8_400_000)).toBe("$84k");
    expect(compactMoney(120_000)).toBe("$1,200");
  });
});

describe("dates", () => {
  it("formats ISO dates without timezone drift", () => {
    expect(longDate("2026-12-10")).toBe("10 Dec 2026");
    expect(shortDate("2026-01-02")).toBe("2 Jan");
    expect(monthLabel("2026-12")).toBe("Dec 2026");
  });

  it("shows a dash for a missing date", () => {
    expect(longDate(null)).toBe("—");
    expect(shortDate(undefined)).toBe("—");
  });

  it("counts whole days between dates", () => {
    expect(daysBetween("2026-12-10", "2026-12-13")).toBe(3);
    expect(daysBetween("2026-12-10", "2026-12-10")).toBe(0);
    expect(daysBetween("2026-12-10", "2026-12-01")).toBe(-9);
  });

  it("speaks relatively", () => {
    expect(relativeDay("2026-12-10", "2026-12-10")).toBe("today");
    expect(relativeDay("2026-12-11", "2026-12-10")).toBe("tomorrow");
    expect(relativeDay("2026-12-09", "2026-12-10")).toBe("yesterday");
    expect(relativeDay("2026-12-03", "2026-12-10")).toBe("7 days ago");
    expect(relativeDay("2026-12-14", "2026-12-10")).toBe("in 4 days");
  });
});

describe("money input", () => {
  it("round-trips whole dollars", () => {
    expect(centsToInput(12_000_000)).toBe("120000");
    expect(centsToInput(120_050)).toBe("1201");
    expect(inputToCents("120000")).toBe(12_000_000);
    expect(inputToCents("1,200")).toBe(120_000);
    expect(inputToCents("")).toBe(0);
  });
});

describe("websiteHref", () => {
  it("links host-like websites and keeps existing schemes", () => {
    expect(websiteHref("northwind.example")).toBe("https://northwind.example");
    expect(websiteHref("https://example.com/path")).toBe("https://example.com/path");
  });

  it("leaves plain text alone", () => {
    expect(websiteHref("not a url")).toBeNull();
    expect(websiteHref("")).toBeNull();
  });
});

describe("initials", () => {
  it("takes the first two words", () => {
    expect(initials("Grace Kim")).toBe("GK");
    expect(initials("Theo")).toBe("T");
  });
});
