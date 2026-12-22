/** Dates are stored as local "YYYY-MM-DD" strings to avoid timezone drift. */

export function toISODate(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseISODate(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
}

export function today() {
  return toISODate(new Date());
}

export function addDays(iso: string, days: number) {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function daysBetween(a: string, b: string) {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86_400_000);
}

export function startOfMonth(iso: string) {
  return `${iso.slice(0, 7)}-01`;
}

export function endOfMonth(iso: string) {
  const d = parseISODate(startOfMonth(iso));
  d.setMonth(d.getMonth() + 1);
  d.setDate(0);
  return toISODate(d);
}

export function addMonths(iso: string, months: number) {
  const d = parseISODate(startOfMonth(iso));
  d.setMonth(d.getMonth() + months);
  return toISODate(d);
}

/** Monday as first day of week. */
export function startOfWeek(iso: string) {
  const d = parseISODate(iso);
  const diff = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - diff);
  return toISODate(d);
}

export function endOfWeek(iso: string) {
  return addDays(startOfWeek(iso), 6);
}

export function isSameMonth(a: string, b: string) {
  return a.slice(0, 7) === b.slice(0, 7);
}

const dayFmt = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const shortFmt = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" });
const monthFmt = new Intl.DateTimeFormat("en-GB", { month: "short" });
const monthYearFmt = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });

export function formatDate(iso: string) {
  return dayFmt.format(parseISODate(iso));
}
export function formatShortDate(iso: string) {
  return shortFmt.format(parseISODate(iso));
}
export function formatMonth(iso: string) {
  return monthFmt.format(parseISODate(iso));
}
/** "Jan ’27" */
export function formatMonthShortYear(iso: string) {
  return `${formatMonth(iso)} ’${iso.slice(2, 4)}`;
}
export function formatMonthYear(iso: string) {
  return monthYearFmt.format(parseISODate(iso));
}

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return "Good Morning";
  if (h < 17) return "Good Afternoon";
  return "Good Evening";
}
