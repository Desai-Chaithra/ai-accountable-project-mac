import { STATUS_LABELS } from "../lib/format";
import type { Status } from "../api/types";

export function StatusChip({ status }: { status: Status }) {
  return (
    <span className={`chip ${status}`} data-status={status}>
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}
