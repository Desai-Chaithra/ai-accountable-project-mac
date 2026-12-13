import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { ApiError } from "../api/client";
import { useDeleteOrganization, useOrganizations } from "../api/queries";
import type { Organization } from "../api/types";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { DataTable, type DataColumn } from "../components/DataTable";
import { OrganizationForm } from "../components/OrganizationForm";
import { Button } from "../ui/Button";
import { PageHeader } from "../ui/PageHeader";
import { SearchField } from "../ui/SearchField";
import { useToast } from "../ui/Toast";
import { useDebounced } from "../lib/useDebounced";
import { useTableState } from "../lib/tableParams";
import { websiteHref } from "../lib/format";

export function Organizations() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const { state, update, toggleSort, clear } = useTableState({ sort: "name" });

  const [search, setSearch] = useState(state.q);
  const debounced = useDebounced(search);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Organization | null>(null);
  const [target, setTarget] = useState<Organization | null>(null);

  const query = useOrganizations({ ...state, q: debounced });
  const remove = useDeleteOrganization();

  useEffect(() => {
    if (debounced === search && debounced !== state.q) update({ q: debounced });
  }, [debounced, search, state.q, update]);

  useEffect(() => {
    setSearch(state.q);
  }, [state.q]);

  const columns = useMemo<DataColumn<Organization>[]>(
    () => [
      {
        id: "name",
        header: "Name",
        sortable: true,
        cell: (row) => <div className="cell-name">{row.name}</div>,
      },
      {
        id: "industry",
        header: "Industry",
        sortable: true,
        cell: (row) => row.industry ?? <span className="muted">—</span>,
      },
      {
        id: "contacts",
        header: "Contacts",
        align: "right",
        cell: (row) => <span className="mono">{row.contact_count}</span>,
      },
      {
        id: "deals",
        header: "Deals",
        align: "right",
        cell: (row) => <span className="mono">{row.deal_count}</span>,
      },
      {
        id: "website",
        header: "Website",
        cell: (row) => {
          if (!row.website) return <span className="muted">—</span>;
          const href = websiteHref(row.website);
          return href ? (
            <a
              className="link"
              href={href}
              target="_blank"
              rel="noreferrer"
              onClick={(event) => event.stopPropagation()}
            >
              {row.website}
            </a>
          ) : (
            row.website
          );
        },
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
      notify("Organization deleted");
      setTarget(null);
    } catch (error) {
      notify(error instanceof ApiError ? error.message : "Could not delete.", "error");
    }
  };

  return (
    <>
      <PageHeader
        title="Organizations"
        subtitle="The companies behind every deal."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            + New organization
          </Button>
        }
      />

      <div className="toolbar">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search organizations"
          label="Search organizations"
        />
        <div className="grow" />
      </div>

      <DataTable
        label="Organizations"
        columns={columns}
        rows={query.data?.items ?? []}
        total={query.data?.total}
        loading={query.isLoading}
        sort={state.sort}
        dir={state.dir}
        onSort={toggleSort}
        getRowId={(row) => row.id}
        onRowActivate={(row) => navigate(`/organizations/${row.id}`)}
        emptyTitle="No organizations yet"
        emptyBody="Add the first company you are working with."
        searching={Boolean(debounced)}
        onClearSearch={() => {
          setSearch("");
          clear();
        }}
      />

      <OrganizationForm
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditing(null);
        }}
        organization={editing}
      />

      <ConfirmDialog
        open={Boolean(target)}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
        title={`Delete ${target?.name ?? "organization"}?`}
        confirmLabel="Delete organization"
        busy={remove.isPending}
        onConfirm={() => void confirmDelete()}
      >
        {target ? (
          <p>
            This keeps {target.contact_count} contact{target.contact_count === 1 ? "" : "s"} and{" "}
            {target.deal_count} deal{target.deal_count === 1 ? "" : "s"}, but they will no longer
            have an organization.
          </p>
        ) : null}
      </ConfirmDialog>
    </>
  );
}
