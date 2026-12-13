/** Table state lives in the URL, so refresh and Back behave. */

import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";

import type { SortDirection, TableState } from "../api/types";

const DIRECTIONS: SortDirection[] = ["asc", "desc"];

export function readTableState(
  params: URLSearchParams,
  defaults: { sort?: string; dir?: SortDirection } = {},
): TableState {
  const dir = params.get("dir");
  return {
    q: params.get("q") ?? "",
    sort: params.get("sort") ?? defaults.sort ?? null,
    dir: DIRECTIONS.includes(dir as SortDirection)
      ? (dir as SortDirection)
      : (defaults.dir ?? "asc"),
    status: params.get("status") ?? undefined,
    stage: params.get("stage") ?? undefined,
  };
}

export function writeTableState(state: TableState, base?: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(base);
  for (const key of ["q", "sort", "dir", "status", "stage"]) {
    const value = state[key as keyof TableState];
    if (value === undefined || value === null || value === "") {
      next.delete(key);
    } else {
      next.set(key, String(value));
    }
  }
  return next;
}

type Defaults = { sort?: string; dir?: SortDirection };

/**
 * `useTableState` is the only hook that touches the URL for tables.
 * A setter with no `q` in the patch keeps the current search text.
 */
export function useTableState(defaults: Defaults = {}) {
  const [params, setParams] = useSearchParams();

  const state = useMemo(() => readTableState(params, defaults), [params, defaults.sort, defaults.dir]);

  const update = useCallback(
    (patch: Partial<TableState>) => {
      setParams((current) => writeTableState({ ...readTableState(current, defaults), ...patch }, current), {
        replace: true,
      });
    },
    [setParams, defaults.sort, defaults.dir],
  );

  const toggleSort = useCallback(
    (column: string) => {
      setParams((current) => {
        const now = readTableState(current, defaults);
        const dir: SortDirection = now.sort === column && now.dir === "asc" ? "desc" : "asc";
        return writeTableState({ ...now, sort: column, dir }, current);
      }, { replace: true });
    },
    [setParams, defaults.sort, defaults.dir],
  );

  const clear = useCallback(() => {
    setParams((current) => {
      const next = new URLSearchParams(current);
      for (const key of ["q", "status", "stage"]) next.delete(key);
      return next;
    }, { replace: true });
  }, [setParams]);

  return { state, update, toggleSort, clear };
}
