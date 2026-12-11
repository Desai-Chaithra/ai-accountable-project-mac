import { describe, expect, it } from "vitest";

import { readTableState, writeTableState } from "./tableParams";

describe("readTableState", () => {
  it("returns empty defaults", () => {
    expect(readTableState(new URLSearchParams())).toEqual({
      q: "",
      sort: null,
      dir: "asc",
      status: undefined,
      stage: undefined,
    });
  });

  it("reads every supported key", () => {
    const state = readTableState(
      new URLSearchParams("q=helix&sort=name&dir=desc&status=lead&stage=won"),
    );
    expect(state).toEqual({
      q: "helix",
      sort: "name",
      dir: "desc",
      status: "lead",
      stage: "won",
    });
  });

  it("falls back for a bad direction", () => {
    expect(readTableState(new URLSearchParams("dir=sideways")).dir).toBe("asc");
  });

  it("uses the page's default sort and direction", () => {
    const state = readTableState(new URLSearchParams(), { sort: "close_date", dir: "desc" });
    expect(state.sort).toBe("close_date");
    expect(state.dir).toBe("desc");
  });

  it("lets the URL beat the page default", () => {
    const state = readTableState(new URLSearchParams("sort=name&dir=asc"), {
      sort: "close_date",
      dir: "desc",
    });
    expect(state.sort).toBe("name");
    expect(state.dir).toBe("asc");
  });
});

describe("writeTableState", () => {
  it("omits empty values instead of writing blanks", () => {
    const params = writeTableState({ q: "", sort: null, dir: "asc" });
    expect(params.toString()).toBe("dir=asc");
  });

  it("round-trips through the query string", () => {
    const state = {
      q: "north wind",
      sort: "industry",
      dir: "desc" as const,
      status: "customer",
      stage: undefined,
    };
    const params = writeTableState(state);
    expect(readTableState(params)).toEqual({ ...state, status: "customer" });
  });

  it("keeps unrelated parameters", () => {
    const params = writeTableState({ q: "x", sort: null, dir: "asc" }, new URLSearchParams("page=2"));
    expect(params.get("page")).toBe("2");
    expect(params.get("q")).toBe("x");
  });

  it("clears a key that is no longer set", () => {
    const params = writeTableState(
      { q: "", sort: null, dir: "asc", status: undefined },
      new URLSearchParams("status=lead&q=old"),
    );
    expect(params.get("status")).toBeNull();
    expect(params.get("q")).toBeNull();
  });
});
