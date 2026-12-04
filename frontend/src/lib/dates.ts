// Dates are handled as "YYYY-MM-DD" strings in the browser's local calendar.

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function toIso(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Today in the browser's time zone (not the UTC date). */
export function todayLocal(): string {
  return toIso(new Date());
}

export function parseIso(iso: string): { y: number; m: number; d: number } {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d };
}

/** Local Date at midnight for an ISO date string. */
export function toDate(iso: string): Date {
  const { y, m, d } = parseIso(iso);
  return new Date(y, m - 1, d);
}

export function isBefore(a: string, b: string): boolean {
  return a < b;
}

/** Whole days from a to b (negative when b is earlier). */
export function daysBetween(a: string, b: string): number {
  const pa = parseIso(a);
  const pb = parseIso(b);
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86_400_000);
}

export function addDays(iso: string, days: number): string {
  const { y, m, d } = parseIso(iso);
  return toIso(new Date(y, m - 1, d + days));
}
