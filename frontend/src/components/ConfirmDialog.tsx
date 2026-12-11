import * as Dialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  confirmLabel?: string;
  tone?: "default" | "danger";
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  children: ReactNode;
};

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  confirmLabel = "Delete",
  tone = "danger",
  busy,
  error,
  onConfirm,
  children,
}: Props) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="dialog" aria-describedby={undefined}>
          <div className="dialog-head">
            <Dialog.Title asChild>
              <h2>{title}</h2>
            </Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="icon-btn" aria-label="Close">
                ✕
              </button>
            </Dialog.Close>
          </div>
          <div className="dialog-body">{children}</div>
          {error ? (
            <div className="dialog-body" role="alert" style={{ color: "var(--raspberry)" }}>
              {error}
            </div>
          ) : null}
          <div className="dialog-foot">
            <Dialog.Close asChild>
              <button type="button" className="btn ghost">
                Cancel
              </button>
            </Dialog.Close>
            <button
              type="button"
              className={tone === "danger" ? "btn danger" : "btn primary"}
              onClick={onConfirm}
              disabled={busy}
            >
              {busy ? "Working…" : confirmLabel}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
