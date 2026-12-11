import { STAGE_LABELS } from "../lib/format";
import type { Stage } from "../api/types";

/** One place decides what a stage looks like. */
export function StageChip({ stage }: { stage: Stage }) {
  return (
    <span className={`chip ${stage}`} data-stage={stage}>
      {STAGE_LABELS[stage] ?? stage}
    </span>
  );
}
