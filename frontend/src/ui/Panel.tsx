import type { ReactNode } from "react";

type Props = {
  title?: string;
  sub?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
};

export function Panel({ title, sub, action, className, children }: Props) {
  return (
    <section className={["panel", className].filter(Boolean).join(" ")}>
      {title ? (
        <div className="panel-head">
          <h2>{title}</h2>
          {action ?? (sub ? <span className="sub">{sub}</span> : null)}
        </div>
      ) : null}
      {children}
    </section>
  );
}
