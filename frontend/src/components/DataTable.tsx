import { useMemo, type ReactNode } from "react";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";

import { EmptyState } from "../ui/EmptyState";
import { Skeleton } from "../ui/Skeleton";

export type DataColumn<T> = {
  id: string;
  header: string;
  sortable?: boolean;
  align?: "left" | "right";
  cell: (row: T) => ReactNode;
};

type Props<T> = {
  columns: DataColumn<T>[];
  rows: T[];
  total?: number;
  loading?: boolean;
  sort?: string | null;
  dir?: "asc" | "desc";
  onSort?: (id: string) => void;
  getRowId: (row: T) => string | number;
  onRowActivate?: (row: T) => void;
  emptyTitle: string;
  emptyBody?: ReactNode;
  emptyAction?: ReactNode;
  searching?: boolean;
  onClearSearch?: () => void;
  label: string;
};

export function DataTable<T>({
  columns,
  rows,
  total,
  loading,
  sort,
  dir = "asc",
  onSort,
  getRowId,
  onRowActivate,
  emptyTitle,
  emptyBody,
  emptyAction,
  searching,
  onClearSearch,
  label,
}: Props<T>) {
  const definitions = useMemo<ColumnDef<T>[]>(
    () =>
      columns.map((column) => ({
        id: column.id,
        header: column.header,
        cell: (info) => column.cell(info.row.original),
      })),
    [columns],
  );

  const table = useReactTable({
    data: rows,
    columns: definitions,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => String(getRowId(row)),
  });

  if (loading) {
    return (
      <div className="table-wrap">
        <Skeleton rows={6} />
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="table-wrap">
        {searching ? (
          <EmptyState
            title="No matches"
            body="Nothing matches that search."
            action={
              onClearSearch ? (
                <button type="button" className="btn small" onClick={onClearSearch}>
                  Clear search
                </button>
              ) : null
            }
          />
        ) : (
          <EmptyState title={emptyTitle} body={emptyBody} action={emptyAction} />
        )}
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <div className="table-meta">
        <span>
          {rows.length === total || total === undefined
            ? `${rows.length} ${rows.length === 1 ? "row" : "rows"}`
            : `${rows.length} of ${total}`}
        </span>
        {loading ? <span>Refreshing…</span> : null}
      </div>
      <table className="grid" aria-label={label}>
        <thead>
          <tr>
            {columns.map((column) => {
              const active = sort === column.id;
              return (
                <th
                  key={column.id}
                  className={[column.sortable ? "sortable" : "", active ? "sorted" : ""]
                    .filter(Boolean)
                    .join(" ")}
                  style={column.align === "right" ? { textAlign: "right" } : undefined}
                  aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : undefined}
                >
                  {column.sortable && onSort ? (
                    <button
                      type="button"
                      className="th-button"
                      onClick={() => onSort(column.id)}
                    >
                      {column.header}
                      <span className="arrow" aria-hidden="true">
                        {active ? (dir === "asc" ? "▲" : "▼") : "↕"}
                      </span>
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr
              key={row.id}
              className={onRowActivate ? "clickable" : undefined}
              tabIndex={onRowActivate ? 0 : undefined}
              onClick={onRowActivate ? () => onRowActivate(row.original) : undefined}
              onKeyDown={
                onRowActivate
                  ? (event) => {
                      if (event.key === "Enter") onRowActivate(row.original);
                    }
                  : undefined
              }
            >
              {row.getVisibleCells().map((cell, index) => {
                const column = columns[index];
                return (
                  <td
                    key={cell.id}
                    style={column?.align === "right" ? { textAlign: "right" } : undefined}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
