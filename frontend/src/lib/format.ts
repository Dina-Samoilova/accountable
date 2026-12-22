import { format } from "date-fns";
import { daysBetween, parseIso, toDate } from "./dates";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

/** "$12,500" */
export function money(value: number): string {
  return usd.format(Math.round(value));
}

/** "$1.2M" for $1,000,000 and over, otherwise the full figure. */
export function moneyShort(value: number): string {
  if (Math.abs(value) < 1_000_000) return money(value);
  const millions = Math.round(value / 100_000) / 10;
  return `$${millions.toFixed(1).replace(/\.0$/, "")}M`;
}

/** "50%" */
export function percent(value: number): string {
  return `${Math.round(value)}%`;
}

/** "Dec 4, 2026" */
export function date(iso: string | null | undefined): string {
  if (!iso) return "";
  return format(toDate(iso), "MMM d, yyyy");
}

/** The local date of a moment, such as when a record was added: "Dec 4, 2026" */
export function dateOfMoment(utc: string): string {
  return format(new Date(utc), "MMM d, yyyy");
}

/** "Dec 4" for compact rows */
export function dateShort(iso: string | null | undefined): string {
  if (!iso) return "";
  return format(toDate(iso), "MMM d");
}

/** "Dec 2026", or "Dec" when short. Accepts "2026-12" or a full ISO date. */
export function month(value: string, short = false): string {
  const { y, m } = parseIso(value.length === 7 ? `${value}-01` : value);
  return format(new Date(y, m - 1, 1), short ? "MMM" : "MMM yyyy");
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** "Overdue by 3 days", "Due today", "Due in 5 days" */
export function followUpLabel(dueIso: string, todayIso: string): string {
  const days = daysBetween(todayIso, dueIso);
  if (days < 0) return `Overdue by ${plural(-days, "day")}`;
  if (days === 0) return "Due today";
  return `Due in ${plural(days, "day")}`;
}

export function pluralize(n: number, word: string): string {
  return plural(n, word);
}
