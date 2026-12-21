import type { ReactNode } from "react";

const TONES = {
  seaGreen: "bg-sea-green text-midnight",
  marigold: "bg-marigold text-midnight",
  coral: "bg-coral text-midnight",
  info: "bg-chip-info text-on-brand",
  midnight: "bg-midnight text-sea-mist",
  alert: "bg-chip-alert text-on-brand",
  quiet: "bg-page text-muted",
};

export type ChipTone = keyof typeof TONES;

export function Chip({ tone, children }: { tone: ChipTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex h-[22px] items-center rounded-full px-2.5 text-[13px] leading-[18px] font-semibold whitespace-nowrap ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
