import { compactMoney, money } from "../lib/format";

type Props = {
  cents: number;
  compact?: boolean;
  className?: string;
};

/** Every currency figure on screen goes through here. */
export function Money({ cents, compact = false, className }: Props) {
  return (
    <span className={["mono", className].filter(Boolean).join(" ")} title={money(cents)}>
      {compact ? compactMoney(cents) : money(cents)}
    </span>
  );
}
