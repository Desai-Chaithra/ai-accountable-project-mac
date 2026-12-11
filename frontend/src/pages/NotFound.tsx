import { Link } from "react-router-dom";

import { PageHeader } from "../ui/PageHeader";
import { Panel } from "../ui/Panel";

export function NotFound() {
  return (
    <>
      <PageHeader title="Page not found" subtitle="That address does not exist in Accountable." />
      <Panel>
        <p className="notes">
          Head back to the <Link className="link" to="/">dashboard</Link>.
        </p>
      </Panel>
    </>
  );
}

/** Temporary home for routes that arrive in the next phase. */
export function ComingSoon({ title, note }: { title: string; note: string }) {
  return (
    <>
      <PageHeader title={title} subtitle={note} />
      <Panel>
        <p className="notes">This page is next on the list.</p>
      </Panel>
    </>
  );
}
