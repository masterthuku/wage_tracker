// lib/dates.ts

/** "2026-12-01" -> Date at UTC midnight (safe for @db.Date columns) */
export function parseDateInput(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

/** Date -> "2026-12-01" for <input type="date"> */
export function toDateInputValue(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Display format, always read in UTC so the day never shifts */
export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Today's date in Kenya, as YYYY-MM-DD */
export function todayInNairobi(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
  }).format(new Date());
}