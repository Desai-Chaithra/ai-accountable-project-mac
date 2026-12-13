import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { ApiError } from "../api/client";
import {
  useContact,
  useDeleteActivity,
  useDeleteContact,
  useToggleFollowUp,
} from "../api/queries";
import type { Activity, TimelineEvent } from "../api/types";
import { ActivityForm } from "../components/ActivityForm";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ContactForm } from "../components/ContactForm";
import { Timeline } from "../components/Timeline";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { PageHeader } from "../ui/PageHeader";
import { Panel } from "../ui/Panel";
import { Skeleton } from "../ui/Skeleton";
import { StatusChip } from "../ui/StatusChip";
import { useToast } from "../ui/Toast";
import { todayIso } from "../lib/format";

type BlockingDeal = { id: number; name: string };

export function ContactDetail() {
  const { id } = useParams();
  const contactId = Number(id);
  const navigate = useNavigate();
  const { notify } = useToast();

  const query = useContact(contactId);
  const remove = useDeleteContact();
  const removeActivity = useDeleteActivity();
  const toggle = useToggleFollowUp();

  const [editOpen, setEditOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [activityTarget, setActivityTarget] = useState<TimelineEvent | null>(null);
  const [blocking, setBlocking] = useState<BlockingDeal[] | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (query.isLoading) {
    return (
      <Panel>
        <Skeleton rows={6} />
      </Panel>
    );
  }

  if (query.isError || !query.data) {
    const message =
      query.error instanceof ApiError ? query.error.message : "This contact could not be loaded.";
    return (
      <Panel>
        <EmptyState
          title="Contact not found"
          body={message}
          action={
            <Link className="btn small" to="/contacts">
              Back to contacts
            </Link>
          }
        />
      </Panel>
    );
  }

  const { contact, organization, timeline } = query.data;

  const openActivity = (event: TimelineEvent) => {
    setEditingActivity({
      id: event.id,
      type: event.type as Activity["type"],
      contact_id: contact.id,
      deal_id: null,
      description: event.text,
      occurred_on: event.occurred_on,
      follow_up_on: event.follow_up_on ?? null,
      follow_up_done: event.follow_up_done,
    });
    setActivityOpen(true);
  };

  const confirmDelete = async () => {
    setDeleteError(null);
    try {
      await remove.mutateAsync(contact.id);
      notify("Contact deleted");
      navigate("/contacts");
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
      <p style={{ marginBottom: 6 }}>
        <Link className="link" to="/contacts">
          ← Contacts
        </Link>
      </p>
      <PageHeader
        title={contact.name}
        subtitle={contact.job_title ?? "No job title"}
        actions={
          <>
            <Button
              variant="primary"
              onClick={() => {
                setEditingActivity(null);
                setActivityOpen(true);
              }}
            >
              + Log activity
            </Button>
            <Button onClick={() => setEditOpen(true)}>Edit</Button>
            <Button variant="danger" onClick={() => setConfirmOpen(true)}>
              Delete
            </Button>
          </>
        }
      />

      <div className="detail-grid">
        <Panel title="Timeline" sub={`${timeline.length} entries, newest first`}>
          <Timeline
            events={timeline}
            today={todayIso()}
            onEdit={openActivity}
            onDelete={setActivityTarget}
            onToggleFollowUp={(event, done) =>
              toggle.mutate(
                { id: event.id, done },
                {
                  onError: (error) =>
                    notify(
                      error instanceof ApiError ? error.message : "Could not update.",
                      "error",
                    ),
                },
              )
            }
          />
        </Panel>

        <Panel title="Details">
          <dl className="def-list">
            <dt>Status</dt>
            <dd>
              <StatusChip status={contact.status} />
            </dd>
            <dt>Organization</dt>
            <dd>
              {organization ? (
                <Link className="link" to={`/organizations/${organization.id}`}>
                  {organization.name}
                </Link>
              ) : (
                <span className="muted">No organization</span>
              )}
            </dd>
            <dt>Email</dt>
            <dd>{contact.email ?? <span className="muted">—</span>}</dd>
            <dt>Phone</dt>
            <dd>{contact.phone ?? <span className="muted">—</span>}</dd>
            <dt>Job title</dt>
            <dd>{contact.job_title ?? <span className="muted">—</span>}</dd>
          </dl>
        </Panel>
      </div>

      <ContactForm open={editOpen} onOpenChange={setEditOpen} contact={contact} />
      <ActivityForm
        open={activityOpen}
        onOpenChange={(open) => {
          setActivityOpen(open);
          if (!open) setEditingActivity(null);
        }}
        contactId={contact.id}
        activity={editingActivity}
      />

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          setConfirmOpen(open);
          if (!open) setBlocking(null);
        }}
        title={`Delete ${contact.name}?`}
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
          <p>Their activities go with them.</p>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(activityTarget)}
        onOpenChange={(open) => {
          if (!open) setActivityTarget(null);
        }}
        title="Delete this activity?"
        confirmLabel="Delete activity"
        busy={removeActivity.isPending}
        onConfirm={() => {
          if (!activityTarget) return;
          removeActivity.mutate(activityTarget.id, {
            onSuccess: () => {
              notify("Activity deleted");
              setActivityTarget(null);
            },
            onError: (error) =>
              notify(error instanceof ApiError ? error.message : "Could not delete.", "error"),
          });
        }}
      >
        <p>“{activityTarget?.text}” will be removed from the timeline.</p>
      </ConfirmDialog>
    </>
  );
}
