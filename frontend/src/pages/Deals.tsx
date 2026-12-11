import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { ApiError } from "../api/client";
import { useDeals, useDeleteDeal } from "../api/queries";
import type { Deal } from "../api/types";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { DataTable, type DataColumn } from "../components/DataTable";
import { DealForm } from "../components/DealForm";
import { Button } from "../ui/Button";
import { LateBadge } from "../ui/LateBadge";
import { Money } from "../ui/Money";
import { PageHeader } from "../ui/PageHeader";
import { SearchField } from "../ui/SearchField";
import { StageChip } from "../ui/StageChip";
import { useToast } from "../ui/Toast";
import { longDate } from "../lib/format";
import { useDebounced } from "../lib/useDebounced";
import { useTableState } from "../lib/tableParams";

export function Deals() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const { state, update, toggleSort, clear } = useTableState({ sort: "close_date" });

  const [search, setSearch] = useState(state.q);
  const debounced = useDebounced(search);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Deal | null>(null);
  const [target, setTarget] = useState<Deal | null>(null);

  const query = useDeals({ ...state, q: debounced });
  const remove = useDeleteDeal();

  useEffect(() => {
    if (debounced === search && debounced !== state.q) update({ q: debounced });
  }, [debounced, state.q, update]);

  useEffect(() => {
    setSearch(state.q);
  }, [state.q]);

  const columns = useMemo<DataColumn<Deal>[]>(
    () => [
      {
        id: "name",
        header: "Deal",
        sortable: true,
        cell: (row) => (
          <div>
            <div className="cell-name">{row.name}</div>
            <div className="cell-under">
              {row.organization_name ?? "No organization"} · {row.main_contact_name}
            </div>
          </div>
        ),
      },
      {
        id: "stage",
        header: "Stage",
        sortable: true,
        cell: (row) => <StageChip stage={row.stage} />,
      },
      {
        id: "value_cents",
        header: "Value",
        sortable: true,
        align: "right",
        cell: (row) => <Money cents={row.value_cents} />,
      },
      {
        id: "probability",
        header: "Probability",
        sortable: true,
        align: "right",
        cell: (row) => (
          <span className="mono">{row.stage === "won" || row.stage === "lost" ? "—" : `${row.probability}%`}</span>
        ),
      },
      {
        id: "close_date",
        header: "Close date",
        sortable: true,
        cell: (row) => (
          <span>
            {longDate(row.close_date)}
            {row.late ? <LateBadge /> : null}
          </span>
        ),
      },
      {
        id: "actions",
        header: "",
        align: "right",
        cell: (row) => (
          <div className="row-actions">
            <button
              type="button"
              className="icon-btn"
              aria-label={`Edit ${row.name}`}
              onClick={(event) => {
                event.stopPropagation();
                setEditing(row);
                setFormOpen(true);
              }}
            >
              ✎
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label={`Delete ${row.name}`}
              onClick={(event) => {
                event.stopPropagation();
                setTarget(row);
              }}
            >
              🗑
            </button>
          </div>
        ),
      },
    ],
    [],
  );

  const confirmDelete = async () => {
    if (!target) return;
    try {
      await remove.mutateAsync(target.id);
      notify("Deal deleted");
      setTarget(null);
    } catch (error) {
      notify(error instanceof ApiError ? error.message : "Could not delete.", "error");
    }
  };

  return (
    <>
      <PageHeader
        title="Deals"
        subtitle="Every deal, in one table."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            + New deal
          </Button>
        }
      />

      <div className="toolbar">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search deals"
          label="Search deals"
        />
        <div className="grow" />
      </div>

      <DataTable
        label="Deals"
        columns={columns}
        rows={query.data?.items ?? []}
        total={query.data?.total}
        loading={query.isLoading}
        sort={state.sort}
        dir={state.dir}
        onSort={toggleSort}
        getRowId={(row) => row.id}
        onRowActivate={(row) => navigate(`/deals/${row.id}`)}
        emptyTitle="No deals yet"
        emptyBody="Add the first thing you are trying to win."
        searching={Boolean(debounced)}
        onClearSearch={() => {
          setSearch("");
          clear();
        }}
      />

      <DealForm
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditing(null);
        }}
        deal={editing}
      />

      <ConfirmDialog
        open={Boolean(target)}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
        title={`Delete ${target?.name ?? "deal"}?`}
        confirmLabel="Delete deal"
        busy={remove.isPending}
        onConfirm={() => void confirmDelete()}
      >
        <p>This also removes its activities and its stage history.</p>
      </ConfirmDialog>
    </>
  );
}
