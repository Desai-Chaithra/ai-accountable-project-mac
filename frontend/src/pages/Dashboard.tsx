import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ApiError } from "../api/client";
import { useDashboard, useToggleFollowUp } from "../api/queries";
import type { Dashboard as DashboardData, FollowUpItem } from "../api/types";
import { PageHeader } from "../ui/PageHeader";
import { Panel } from "../ui/Panel";
import { Skeleton } from "../ui/Skeleton";
import { useToast } from "../ui/Toast";
import { STAGE_LABELS, longDate, money, shortDate, todayIso } from "../lib/format";

const STAGE_COLOR: Record<string, string> = {
  new: "var(--cerulean)",
  qualified: "var(--green)",
  proposal: "var(--marigold)",
  negotiation: "var(--coral)",
  won: "var(--won)",
  lost: "var(--raspberry)",
};

/** Tooltip card shared by both charts, always in whole dollars. */
function MoneyTooltip({
  active,
  payload,
  label,
  field,
  labelFor,
}: {
  active?: boolean;
  payload?: Array<{ value?: number | string }>;
  label?: string | number;
  field: "revenue_cents" | "deals_won";
  labelFor?: string;
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0] as unknown as { payload: Record<string, unknown> };
  const row = point.payload as { revenue_cents: number; deals_won: number; month: string };
  const value = field === "revenue_cents" ? money(row.revenue_cents) : String(row.deals_won);
  return (
    <div className="chart-tip">
      <div className="when">{labelFor ?? label ?? row.month}</div>
      <div className="mono">{value}</div>
    </div>
  );
}

export function Dashboard() {
  const query = useDashboard();
  const toggle = useToggleFollowUp();
  const { notify } = useToast();
  const today = todayIso();

  if (query.isLoading) {
    return (
      <>
        <PageHeader title="Dashboard" subtitle="Your pipeline at a glance" />
        <Panel>
          <Skeleton rows={8} />
        </Panel>
      </>
    );
  }

  if (query.isError || !query.data) {
    const message =
      query.error instanceof ApiError ? query.error.message : "The dashboard could not be loaded.";
    return (
      <>
        <PageHeader title="Dashboard" subtitle="Your pipeline at a glance" />
        <Panel>
          <p className="empty">{message}</p>
        </Panel>
      </>
    );
  }

  const data = query.data;
  const biggest = Math.max(...data.funnel.map((row) => row.value_cents), 1);

  const markDone = (item: FollowUpItem) => {
    toggle.mutate(
      { id: item.id, done: true },
      {
        onError: (error) =>
          notify(error instanceof ApiError ? error.message : "Could not update.", "error"),
      },
    );
  };

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="Your pipeline at a glance"
        actions={<span className="pill-date">Today · {longDate(today)}</span>}
      />

      <div className="kpis">
        <Kpi
          label="Revenue won"
          value={money(data.revenue_won_cents)}
          caption="Closed in the last 12 months"
        />
        <Kpi
          label="Deals won"
          value={String(data.deals_won)}
          caption={averageLabel(data)}
        />
        <Kpi
          label="Open pipeline"
          value={money(data.open_pipeline_cents)}
          caption={`${data.open_count} open deals`}
        />
        <Kpi
          label="Expected revenue"
          value={money(data.open_expected_cents)}
          caption={closeRateLabel(data)}
        />
      </div>

      <div className="dash-grid">
        <Panel
          className="span2"
          title="Revenue won"
          sub="Per month, last 12 months"
        >
          <ChartFrame
            summary={`Revenue won per month: ${data.months
              .map((month) => `${month.label} ${money(month.revenue_cents)}`)
              .join(", ")}.`}
          >
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={data.months} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--green)" stopOpacity={0.16} />
                    <stop offset="100%" stopColor="var(--green)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--hair)" />
                <XAxis
                  dataKey="label"
                  interval={0}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: "var(--muted)" }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={58}
                  tickFormatter={(value: number) => money(value)}
                  tick={{ fontSize: 11, fill: "var(--muted)" }}
                />
                <Tooltip
                  cursor={{ stroke: "var(--hair)" }}
                  content={<MoneyTooltip field="revenue_cents" />}
                />
                <Area
                  type="monotone"
                  dataKey="revenue_cents"
                  stroke="var(--green-ink)"
                  strokeWidth={2}
                  fill="url(#revenueFill)"
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 0, fill: "var(--green-ink)" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </ChartFrame>
        </Panel>

        <Panel title="Pipeline by stage" sub="All six stages">
          <div className="funnel">
            {data.funnel.map((row) => (
              <div className="funnel-row" key={row.stage}>
                <span className="funnel-label">
                  <i
                    className="dot"
                    style={{ background: STAGE_COLOR[row.stage] }}
                    aria-hidden="true"
                  />
                  {STAGE_LABELS[row.stage]}
                </span>
                <div className="funnel-bar">
                  <span
                    style={{
                      width: `${Math.round((row.value_cents / biggest) * 100)}%`,
                      background: STAGE_COLOR[row.stage],
                    }}
                  />
                </div>
                <span className="value">{money(row.value_cents)}</span>
                <span className="funnel-count">
                  {row.count} {row.count === 1 ? "deal" : "deals"}
                </span>
              </div>
            ))}
          </div>
          <div className="funnel-foot">
            <span>Expected from open</span>
            <span className="mono">{money(data.open_expected_cents)}</span>
          </div>
        </Panel>

        <Panel title="Deals won" sub="Per month">
          <ChartFrame summary={wonSummary(data)}>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={data.months} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--hair)" />
                <XAxis
                  dataKey="label"
                  interval={0}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 10, fill: "var(--muted)" }}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  width={26}
                  tick={{ fontSize: 11, fill: "var(--muted)" }}
                />
                <Tooltip content={<MoneyTooltip field="deals_won" />} cursor={{ fill: "var(--page)" }} />
                <Bar
                  dataKey="deals_won"
                  fill="var(--marigold)"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={26}
                />
              </BarChart>
            </ResponsiveContainer>
          </ChartFrame>
        </Panel>

        <Panel title="Recent activity" sub="Newest first">
          {data.recent.length === 0 ? (
            <p className="empty">Nothing logged yet. Activity and stage moves show up here.</p>
          ) : (
            <div className="activity-list">
              {data.recent.map((event) => (
                <article className="activity" key={`${event.kind}-${event.id}`}>
                  <span className="ico" aria-hidden="true">
                    {event.kind === "stage" ? "→" : event.type === "call" ? "☎" : event.type === "email" ? "✉" : "✎"}
                  </span>
                  <div>
                    <span className="text">{event.text}</span>
                    <span className="sub">
                      <Link className="link" to={`/${event.record_type}s/${event.record_id}`}>
                        {event.record_name}
                      </Link>
                      {event.context ? ` · ${event.context}` : ""}
                    </span>
                  </div>
                  <span className="when">{shortDate(event.occurred_on)}</span>
                </article>
              ))}
            </div>
          )}
        </Panel>

        <Panel title="Follow-ups" sub={`${data.follow_ups.overdue.length + data.follow_ups.upcoming.length} open`}>
          <FollowGroup
            title="Overdue"
            items={data.follow_ups.overdue}
            overdue
            onDone={markDone}
          />
          <FollowGroup title="Next 7 days" items={data.follow_ups.upcoming} onDone={markDone} />
        </Panel>
      </div>
    </>
  );
}

function Kpi({ label, value, caption }: { label: string; value: string; caption: string }) {
  return (
    <div className="kpi">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      <div className="under">{caption}</div>
    </div>
  );
}

/** A wrapper that gives a chart an accessible name and a text alternative. */
function ChartFrame({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={summary}>
      <div aria-hidden="true">{children}</div>
      <p className="visually-hidden">{summary}</p>
    </div>
  );
}

function FollowGroup({
  title,
  items,
  overdue = false,
  onDone,
}: {
  title: string;
  items: FollowUpItem[];
  overdue?: boolean;
  onDone: (item: FollowUpItem) => void;
}) {
  return (
    <section className="follow-group" aria-label={`${title} follow-ups`}>
      <div className="follow-title">
        <span>{title}</span>
        <span>{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="muted" style={{ fontSize: 12 }}>
          {overdue ? "Nothing overdue. Nicely kept." : "Nothing due in the next 7 days."}
        </p>
      ) : (
        items.map((item) => (
          <label className="follow" key={item.id}>
            <input
              type="checkbox"
              aria-label={`Mark ${item.description} done`}
              onChange={() => onDone(item)}
            />
            <span>
              {item.description}
              <span className="sub">
                <Link className="link" to={`/${item.record_type}s/${item.record_id}`}>
                  {item.record_name}
                </Link>
              </span>
            </span>
            <span className={overdue ? "due overdue" : "due"}>{shortDate(item.due_on)}</span>
          </label>
        ))
      )}
    </section>
  );
}

function averageLabel(data: DashboardData): string {
  if (data.deals_won === 0) return "No deals won yet";
  return `${money(Math.round(data.revenue_won_cents / data.deals_won))} avg per deal`;
}

function closeRateLabel(data: DashboardData): string {
  if (data.open_pipeline_cents === 0) return "No open pipeline";
  const rate = Math.round((data.open_expected_cents / data.open_pipeline_cents) * 100);
  return `${rate}% weighted`;
}

function wonSummary(data: DashboardData): string {
  const parts = data.months.map((month) => `${month.label} ${month.deals_won}`);
  return `Deals won per month: ${parts.join(", ")}.`;
}

export { STAGE_COLOR };
