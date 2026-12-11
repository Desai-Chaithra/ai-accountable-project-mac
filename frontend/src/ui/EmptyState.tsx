import type { ReactNode } from "react";

type Props = {
  title: string;
  body?: ReactNode;
  action?: ReactNode;
};

export function EmptyState({ title, body, action }: Props) {
  return (
    <div className="empty">
      <b>{title}</b>
      {body ? <div>{body}</div> : null}
      {action ? <div style={{ marginTop: 12 }}>{action}</div> : null}
    </div>
  );
}
