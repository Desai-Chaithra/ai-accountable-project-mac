import { useState } from "react";
import { Link } from "react-router-dom";

import type { TimelineEvent } from "../api/types";
import { shortDate } from "../lib/format";
import { EmptyState } from "../ui/EmptyState";

const ICONS: Record<string, string> = { note: "✎", call: "☎", email: "✉", stage: "→" };

type Props = {
  events: TimelineEvent[];
  today: string;
  onEdit?: (event: TimelineEvent) => void;
  onDelete?: (event: TimelineEvent) => void;
  onToggleFollowUp?: (event: TimelineEvent, done: boolean) => void;
  emptyTitle?: string;
};

/** Activities and stage changes in the order the API returned them. */
export function Timeline({
  events,
  today,
  onEdit,
  onDelete,
  onToggleFollowUp,
  emptyTitle = "Nothing logged yet",
}: Props) {
  const [menu, setMenu] = useState<number | null>(null);

  if (events.length === 0) {
    return <EmptyState title={emptyTitle} />;
  }

  return (
    <div className="timeline">
      {events.map((event) => {
        const overdue = Boolean(event.follow_up_on && event.follow_up_on < today);
        return (
          <article
            key={`${event.kind}-${event.id}`}
            className="timeline-item"
            data-kind={event.kind}
          >
            <span className={event.kind === "stage" ? "disc stage" : "disc"} aria-hidden="true">
              {ICONS[event.kind === "stage" ? "stage" : event.type] ?? "•"}
            </span>
            <div>
              <div className="text">{event.text}</div>
              <div className="sub">
                {event.kind === "stage" ? (
                  <span>Stage change</span>
                ) : (
                  <span>{event.type === "note" ? "Note" : event.type === "call" ? "Call" : "Email"}</span>
                )}
                {" · "}
                <Link className="link" to={`/${event.record_type}s/${event.record_id}`}>
                  {event.record_name}
                </Link>
                {event.context ? ` · ${event.context}` : ""}
              </div>
              {event.follow_up_on ? (
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 7,
                    marginTop: 6,
                    fontSize: 11.5,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={event.follow_up_done}
                    disabled={!onToggleFollowUp}
                    onChange={(change) => onToggleFollowUp?.(event, change.target.checked)}
                    style={{ accentColor: "var(--green)" }}
                  />
                  <span className={overdue && !event.follow_up_done ? "due overdue" : "muted"}>
                    Follow up {shortDate(event.follow_up_on)}
                    {event.follow_up_done ? " (done)" : overdue ? " — overdue" : ""}
                  </span>
                </label>
              ) : null}
            </div>
            <div style={{ display: "flex", gap: 6, alignItems: "flex-start" }}>
              <span className="when">{shortDate(event.occurred_on)}</span>
              {event.editable && (onEdit || onDelete) ? (
                <div className="menu">
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Actions for ${event.text}`}
                    aria-expanded={menu === event.id}
                    onClick={() => setMenu(menu === event.id ? null : event.id)}
                  >
                    ⋯
                  </button>
                  {menu === event.id ? (
                    <div className="menu-pop">
                      {onEdit ? (
                        <button
                          type="button"
                          onClick={() => {
                            setMenu(null);
                            onEdit(event);
                          }}
                        >
                          Edit
                        </button>
                      ) : null}
                      {onDelete ? (
                        <button
                          type="button"
                          onClick={() => {
                            setMenu(null);
                            onDelete(event);
                          }}
                        >
                          Delete
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}
