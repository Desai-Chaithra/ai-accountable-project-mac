import type { ReactNode } from "react";

type Props = {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
};

/** Label, control and error: the one form row every form uses. */
export function Field({ label, htmlFor, error, hint, className, children }: Props) {
  return (
    <div className={["field", className].filter(Boolean).join(" ")}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {error ? (
        <span className="error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="cell-under">{hint}</span>
      ) : null}
    </div>
  );
}
