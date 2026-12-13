import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { ApiError } from "../api/client";
import { useDeleteOrganization, useOrganization } from "../api/queries";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ContactForm } from "../components/ContactForm";
import { OrganizationForm } from "../components/OrganizationForm";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { PageHeader } from "../ui/PageHeader";
import { Panel } from "../ui/Panel";
import { Skeleton } from "../ui/Skeleton";
import { StageChip } from "../ui/StageChip";
import { StatusChip } from "../ui/StatusChip";
import { Money } from "../ui/Money";
import { useToast } from "../ui/Toast";
import { longDate, websiteHref } from "../lib/format";

export function OrganizationDetail() {
  const { id } = useParams();
  const orgId = Number(id);
  const navigate = useNavigate();
  const { notify } = useToast();

  const query = useOrganization(orgId);
  const remove = useDeleteOrganization();

  const [editOpen, setEditOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (query.isLoading) {
    return (
      <Panel>
        <Skeleton rows={5} />
      </Panel>
    );
  }

  if (query.isError || !query.data) {
    const message =
      query.error instanceof ApiError ? query.error.message : "This organization could not be loaded.";
    return (
      <Panel>
        <EmptyState
          title="Organization not found"
          body={message}
          action={
            <Link className="btn small" to="/organizations">
              Back to organizations
            </Link>
          }
        />
      </Panel>
    );
  }

  const { organization, contacts, deals } = query.data;

  const confirmDelete = async () => {
    try {
      await remove.mutateAsync(organization.id);
      notify("Organization deleted");
      navigate("/organizations");
    } catch (error) {
      notify(error instanceof ApiError ? error.message : "Could not delete.", "error");
    }
  };

  return (
    <>
      <p style={{ marginBottom: 6 }}>
        <Link className="link" to="/organizations">
          ← Organizations
        </Link>
      </p>
      <PageHeader
        title={organization.name}
        subtitle={organization.industry ?? "No industry recorded"}
        actions={
          <>
            <Button
              onClick={() => {
                setContactOpen(true);
              }}
            >
              + Add contact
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
          <Panel title="Contacts" sub={`${contacts.length} in total`}>
            {contacts.length === 0 ? (
              <p className="empty">No contacts yet.</p>
            ) : (
              <div className="timeline">
                {contacts.map((contact) => (
                  <div key={contact.id} className="timeline-item">
                    <span className="disc" aria-hidden="true">
                      {contact.name.slice(0, 1)}
                    </span>
                    <div>
                      <div className="text">
                        <Link className="link" to={`/contacts/${contact.id}`}>
                          {contact.name}
                        </Link>{" "}
                        <StatusChip status={contact.status} />
                      </div>
                      <div className="sub">
                        {contact.job_title ?? "No job title"}
                        {contact.email ? ` · ${contact.email}` : ""}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel title="Deals" sub={`${deals.length} in total`}>
            {deals.length === 0 ? (
              <p className="empty">No deals yet.</p>
            ) : (
              <div className="timeline">
                {deals.map((deal) => (
                  <div key={deal.id} className="timeline-item">
                    <span className="disc stage" aria-hidden="true">
                      ◆
                    </span>
                    <div>
                      <div className="text">
                        <Link className="link" to={`/deals/${deal.id}`}>
                          {deal.name}
                        </Link>
                      </div>
                      <div className="sub">
                        <StageChip stage={deal.stage} /> · {longDate(deal.close_date)}
                      </div>
                    </div>
                    <div className="when">
                      <Money cents={deal.value_cents} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>

        <Panel title="Details">
          <dl className="def-list">
            <dt>Website</dt>
            <dd>
              {organization.website ? (
                websiteHref(organization.website) ? (
                  <a
                    className="link"
                    href={websiteHref(organization.website)!}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {organization.website}
                  </a>
                ) : (
                  organization.website
                )
              ) : (
                <span className="muted">—</span>
              )}
            </dd>
            <dt>Industry</dt>
            <dd>{organization.industry ?? <span className="muted">—</span>}</dd>
            <dt>Contacts</dt>
            <dd className="mono">{organization.contact_count}</dd>
            <dt>Deals</dt>
            <dd className="mono">{organization.deal_count}</dd>
            <dt>Notes</dt>
            <dd className="notes">{organization.notes ?? <span className="muted">No notes</span>}</dd>
          </dl>
        </Panel>
      </div>

      <OrganizationForm
        open={editOpen}
        onOpenChange={setEditOpen}
        organization={organization}
      />
      <ContactForm
        open={contactOpen}
        onOpenChange={setContactOpen}
        organizationId={organization.id}
      />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Delete ${organization.name}?`}
        confirmLabel="Delete organization"
        busy={remove.isPending}
        onConfirm={() => void confirmDelete()}
      >
        <p>
          This keeps {organization.contact_count} contact
          {organization.contact_count === 1 ? "" : "s"} and {organization.deal_count} deal
          {organization.deal_count === 1 ? "" : "s"}, but they will no longer have an organization.
        </p>
      </ConfirmDialog>
    </>
  );
}
