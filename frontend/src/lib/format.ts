/** Money, dates and labels — pure functions, tested directly. */

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const STAGE_LABELS: Record<string, string> = {
  new: "New",
  qualified: "Qualified",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

export const STATUS_LABELS: Record<string, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};

/** Cents in, whole dollars out: `$112,000`. */
export function money(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const dollars = Math.round(Math.abs(cents) / 100);
  return `${sign}$${dollars.toLocaleString("en-US")}`;
}

/** A short form for tiles and cards: `$1.1M`, `$84k`. */
export function compactMoney(cents: number): string {
  const dollars = Math.round(cents / 100);
  if (Math.abs(dollars) >= 1_000_000) {
    const millions = dollars / 1_000_000;
    return `$${millions.toFixed(millions >= 10 ? 0 : 1).replace(/\.0$/, "")}M`;
  }
  if (Math.abs(dollars) >= 10_000) return `$${Math.round(dollars / 1000)}k`;
  return money(cents);
}

/** `2026-12-10` → `10 Dec 2026`, without timezone drift. */
export function longDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** `2026-12-10` → `10 Dec`. */
export function shortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [, month, day] = iso.slice(0, 10).split("-").map(Number);
  return `${day} ${MONTHS[month - 1]}`;
}

/** `2026-12-10` → `Dec 2026`. */
export function monthLabel(iso: string): string {
  const [year, month] = iso.slice(0, 7).split("-").map(Number);
  return `${MONTHS[month - 1]} ${year}`;
}

export function daysBetween(from: string, to: string): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

/** `2 days ago`, `today`, `in 3 days` — relative to a given day. */
export function relativeDay(iso: string, today: string): string {
  const delta = daysBetween(today, iso.slice(0, 10));
  if (delta === 0) return "today";
  if (delta === 1) return "tomorrow";
  if (delta === -1) return "yesterday";
  if (delta < 0) return `${Math.abs(delta)} days ago`;
  return `in ${delta} days`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** `1200000` cents → `12000` for the whole-dollar money input. */
export function centsToInput(cents: number): string {
  return String(Math.round(cents / 100));
}

/** A website is linkable when it looks like a host; add a scheme if missing. */
export function websiteHref(website: string): string | null {
  const value = website.trim();
  if (!value || /\s/.test(value)) return null;
  if (/^https?:\/\//i.test(value)) return value;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(value) ? `https://${value}` : null;
}

export function inputToCents(value: string): number {
  const cleaned = value.replace(/[^0-9.]/g, "");
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
}

/** Today as `YYYY-MM-DD`, in the browser's own timezone. */
export function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate(),
  ).padStart(2, "0")}`;
}
