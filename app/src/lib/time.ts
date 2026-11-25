// All class times are shown in Taiwan time (UTC+8, no daylight saving),
// whatever time zone the phone is set to.
const OFFSET_MS = 8 * 3600 * 1000;
const DAY_MS = 24 * 3600 * 1000;

/** A Date whose getUTC* fields read as Taipei wall-clock time. */
export function taipei(iso: string | Date): Date {
  const t = typeof iso === 'string' ? Date.parse(iso) : iso.getTime();
  return new Date(t + OFFSET_MS);
}

const pad = (n: number) => String(n).padStart(2, '0');

export function hhmm(iso: string): string {
  const d = taipei(iso);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** "週三 11/25" or "Wed 11/25" */
export function dayLabel(iso: string | Date, weekdays: string[], locale: string): string {
  const d = taipei(iso);
  const md = `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
  const w = weekdays[d.getUTCDay()];
  return locale.startsWith('zh') ? `週${w} ${md}` : `${w} ${md}`;
}

/** "19:00 到 20:00" / "19:00 to 20:00" (no dashes in visible text). */
export function span(from: string, to: string, locale: string): string {
  return `${from} ${locale.startsWith('zh') ? '到' : 'to'} ${to}`;
}

/** "週三 11/25 19:00 到 20:00" */
export function rangeLabel(start: string, end: string, weekdays: string[], locale: string): string {
  return `${dayLabel(start, weekdays, locale)} ${span(hhmm(start), hhmm(end), locale)}`;
}

/** Whole days from today (Taipei) to the day of `iso`: 0 today, 1 tomorrow. */
export function daysFromToday(iso: string, now = new Date()): number {
  return Math.round((Date.parse(`${dayKey(iso)}T00:00:00Z`) - Date.parse(`${dayKey(now)}T00:00:00Z`)) / DAY_MS);
}

/** Taipei date key "2026-11-25" for grouping. */
export function dayKey(iso: string | Date): string {
  const d = taipei(iso);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Monday 00:00 Taipei of the week containing `now`, plus `weeks` weeks, as a UTC instant. */
export function weekStart(now: Date, weeks: number): Date {
  const d = taipei(now);
  const midnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const sinceMonday = (d.getUTCDay() + 6) % 7;
  return new Date(midnight - sinceMonday * DAY_MS + weeks * 7 * DAY_MS - OFFSET_MS);
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * DAY_MS);
}
