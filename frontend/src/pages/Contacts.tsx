import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ApiError } from "../api/client";
import { useContacts, useDeleteContact } from "../api/queries";
import type { Contact } from "../api/types";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ContactForm } from "../components/ContactForm";
import { DataTable, type DataColumn } from "../components/DataTable";
import { Button } from "../ui/Button";
import { PageHeader } from "../ui/PageHeader";
import { SearchField } from "../ui/SearchField";
import { Segmented } from "../ui/Segmented";
import { StatusChip } from "../ui/StatusChip";
import { useToast } from "../ui/Toast";
import { useDebounced } from "../lib/useDebounced";
import { useTableState } from "../lib/tableParams";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "lead", label: "Lead" },
  { value: "qualified", label: "Qualified" },
  { value: "customer", label: "Customer" },
];

type BlockingDeal = { id: number; name: string };

export function Contacts() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const { state, update, toggleSort, clear } = useTableState({ sort: "name" });

  const [search, setSearch] = useState(state.q);
  const debounced = useDebounced(search);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [target, setTarget] = useState<Contact | null>(null);
  const [blocking, setBlocking] = useState<BlockingDeal[] | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const query = useContacts({ ...state, q: debounced });
  const remove = useDeleteContact();

  useEffect(() => {
    if (debounced === search && debounced !== state.q) update({ q: debounced });
  }, [debounced, state.q, update]);

  useEffect(() => {
    setSearch(state.q);
  }, [state.q]);

  const columns = useMemo<DataColumn<Contact>[]>(
    () => [
      {
        id: "name",
        header: "Name",
        sortable: true,
        cell: (row) => (
          <div>
            <div className="cell-name">{row.name}</div>
            <div className="cell-under">{row.job_title ?? "No job title"}</div>
          </div>
        ),
      },
      {
        id: "organization",
        header: "Organization",
        cell: (row) =>
          row.organization_id ? (
            <Link
              className="link"
              to={`/organizations/${row.organization_id}`}
              onClick={(event) => event.stopPropagation()}
            >
              {row.organization_name}
            </Link>
          ) : (
            <span className="muted">No organization</span>
          ),
      },
      {
        id: "status",
        header: "Status",
        sortable: true,
        cell: (row) => <StatusChip status={row.status} />,
      },
      {
        id: "email",
        header: "Email",
        cell: (row) => row.email ?? <span className="muted">—</span>,
      },
      {
        id: "phone",
        header: "Phone",
        cell: (row) => row.phone ?? <span className="muted">—</span>,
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
                setBlocking(null);
                setDeleteError(null);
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
    setDeleteError(null);
    try {
      await remove.mutateAsync(target.id);
      notify("Contact deleted");
      setTarget(null);
    } catch (error) {
      if (error instanceof ApiError && error.code === "contact_in_use") {
        const list = (error.details as { deals?: BlockingDeal[] } | null)?.deals ?? [];
        setBlocking(list);
        setDeleteError(error.message);
      } else {
        setDeleteError(error instanceof ApiError ? error.message : "Could not delete.");
      }
    }
  };

  return (
    <>
      <PageHeader
        title="Contacts"
        subtitle="The people behind the deals."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            + New contact
          </Button>
        }
      />

      <div className="toolbar">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search contacts"
          label="Search contacts"
        />
        <Segmented
          label="Status filter"
          options={FILTERS}
          value={state.status ?? "all"}
          onChange={(value) => update({ status: value === "all" ? undefined : value })}
        />
        <div className="grow" />
      </div>

      <DataTable
        label="Contacts"
        columns={columns}
        rows={query.data?.items ?? []}
        total={query.data?.total}
        loading={query.isLoading}
        sort={state.sort}
        dir={state.dir}
        onSort={toggleSort}
        getRowId={(row) => row.id}
        onRowActivate={(row) => navigate(`/contacts/${row.id}`)}
        emptyTitle="No contacts yet"
        emptyBody="Add the first person you are working with."
        searching={Boolean(debounced) || Boolean(state.status)}
        onClearSearch={() => {
          setSearch("");
          clear();
        }}
      />

      <ContactForm
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditing(null);
        }}
        contact={editing}
      />

      <ConfirmDialog
        open={Boolean(target)}
        onOpenChange={(open) => {
          if (!open) {
            setTarget(null);
            setBlocking(null);
            setDeleteError(null);
          }
        }}
        title={`Delete ${target?.name ?? "contact"}?`}
        confirmLabel="Delete contact"
        busy={remove.isPending}
        error={blocking ? null : deleteError}
        onConfirm={() => void confirmDelete()}
      >
        {blocking ? (
          <>
            <p>{deleteError}</p>
            <ul>
              {blocking.map((deal) => (
                <li key={deal.id}>
                  <Link className="link" to={`/deals/${deal.id}`}>
                    {deal.name}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>
            Their activities go with them. A contact who is the main contact on any deal cannot be
            deleted.
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
