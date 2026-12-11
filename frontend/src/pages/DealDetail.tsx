import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { ApiError } from "../api/client";
import {
  useDeal,
  useDeleteActivity,
  useDeleteDeal,
  useToggleFollowUp,
  useUpdateDeal,
} from "../api/queries";
import type { Activity, Stage, TimelineEvent } from "../api/types";
import { ActivityForm } from "../components/ActivityForm";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { DealForm } from "../components/DealForm";
import { StageStepper } from "../components/StageStepper";
import { Timeline } from "../components/Timeline";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { LateBadge } from "../ui/LateBadge";
import { Money } from "../ui/Money";
import { PageHeader } from "../ui/PageHeader";
import { Panel } from "../ui/Panel";
import { Skeleton } from "../ui/Skeleton";
import { StageChip } from "../ui/StageChip";
import { StatusChip } from "../ui/StatusChip";
import { useToast } from "../ui/Toast";
import { STAGE_LABELS, longDate, todayIso } from "../lib/format";

export function DealDetail() {
  const { id } = useParams();
  const dealId = Number(id);
  const navigate = useNavigate();
  const { notify } = useToast();

  const query = useDeal(dealId);
  const update = useUpdateDeal(dealId);
  const remove = useDeleteDeal();
  const removeActivity = useDeleteActivity();
  const toggle = useToggleFollowUp();

  const [editOpen, setEditOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [activityTarget, setActivityTarget] = useState<TimelineEvent | null>(null);

  if (query.isLoading) {
    return (
      <Panel>
        <Skeleton rows={6} />
      </Panel>
    );
  }

  if (query.isError || !query.data) {
    const message =
      query.error instanceof ApiError ? query.error.message : "This deal could not be loaded.";
    return (
      <Panel>
        <EmptyState
          title="Deal not found"
          body={message}
          action={
            <Link className="btn small" to="/deals">
              Back to deals
            </Link>
          }
        />
      </Panel>
    );
  }

  const { deal, organization, main_contact, timeline } = query.data;

  const setStage = (stage: Stage) => {
    update.mutate(
      { stage },
      {
        onSuccess: () => notify(`Moved to ${STAGE_LABELS[stage]}`),
        onError: (error) =>
          notify(error instanceof ApiError ? error.message : "Could not change stage.", "error"),
      },
    );
  };

  const openActivity = (event: TimelineEvent) => {
    setEditingActivity({
      id: event.id,
      type: event.type as Activity["type"],
      contact_id: null,
      deal_id: deal.id,
      description: event.text,
      occurred_on: event.occurred_on,
      follow_up_on: event.follow_up_on ?? null,
      follow_up_done: event.follow_up_done,
    });
    setActivityOpen(true);
  };

  return (
    <>
      <p style={{ marginBottom: 6 }}>
        <Link className="link" to="/deals">
          ← Deals
        </Link>
      </p>
      <PageHeader
        title={deal.name}
        subtitle={organization?.name ?? "No organization"}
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
        <div style={{ display: "grid", gap: 16 }}>
          <Panel title="Stage">
            <StageStepper stage={deal.stage} onChange={setStage} busy={update.isPending} />
            <p className="cell-under" style={{ marginTop: 10 }}>
              A stage change applies that stage&apos;s probability and, for Won or Lost, sets the
              close date to today. It is written to the timeline once.
            </p>
          </Panel>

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
        </div>

        <div style={{ display: "grid", gap: 16 }}>
          <Panel title="Value">
            <div className="tiles">
              <div className="tile">
                <div className="label">Value</div>
                <div className="value">
                  <Money cents={deal.value_cents} />
                </div>
              </div>
              <div className="tile">
                <div className="label">Probability</div>
                <div className="value">{deal.probability}%</div>
              </div>
              <div className="tile">
                <div className="label">Close date</div>
                <div className="value">{longDate(deal.close_date)}</div>
                {deal.late ? <LateBadge /> : null}
              </div>
              <div className="tile">
                <div className="label">Stage</div>
                <div className="value">
                  <StageChip stage={deal.stage} />
                </div>
              </div>
            </div>
          </Panel>

          <Panel title="Details">
            <dl className="def-list">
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
              <dt>Main contact</dt>
              <dd>
                <Link className="link" to={`/contacts/${main_contact.id}`}>
                  {main_contact.name}
                </Link>{" "}
                <StatusChip status={main_contact.status} />
              </dd>
              <dt>Expected</dt>
              <dd className="mono">
                <Money cents={Math.round((deal.value_cents * deal.probability) / 100)} />
              </dd>
            </dl>
          </Panel>
        </div>
      </div>

      <DealForm open={editOpen} onOpenChange={setEditOpen} deal={deal} />
      <ActivityForm
        open={activityOpen}
        onOpenChange={(open) => {
          setActivityOpen(open);
          if (!open) setEditingActivity(null);
        }}
        dealId={deal.id}
        activity={editingActivity}
      />

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Delete ${deal.name}?`}
        confirmLabel="Delete deal"
        busy={remove.isPending}
        onConfirm={() => {
          remove.mutate(deal.id, {
            onSuccess: () => {
              notify("Deal deleted");
              navigate("/deals");
            },
            onError: (error) =>
              notify(error instanceof ApiError ? error.message : "Could not delete.", "error"),
          });
        }}
      >
        <p>This also removes its activities and its stage history.</p>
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
