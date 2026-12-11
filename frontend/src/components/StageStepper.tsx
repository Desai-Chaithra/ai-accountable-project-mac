import type { Stage } from "../api/types";
import { STAGE_LABELS } from "../lib/format";

const STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation", "won", "lost"];

type Props = {
  stage: Stage;
  onChange: (stage: Stage) => void;
  busy?: boolean;
};

/** Six stages, one current: the deal page's stage control. */
export function StageStepper({ stage, onChange, busy }: Props) {
  return (
    <div className="stage-stepper" role="group" aria-label="Stage">
      {STAGES.map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={value === stage}
          disabled={busy || value === stage}
          onClick={() => onChange(value)}
        >
          {STAGE_LABELS[value]}
        </button>
      ))}
    </div>
  );
}
