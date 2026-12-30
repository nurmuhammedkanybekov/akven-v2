import { formatDate, pageLang } from "./dates";

/** Formats an amount in one currency. Prices are stored in US dollars; the shop converts them with the owners' rates (see useMoney). */
export function formatPrice(amount: number, currency = "USD", locale = "en"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(amount);
}

/** The price after a discount, rounded to cents the same way a shop would. */
export function discountedPrice(list: number, discountPct: number): number {
  // Multiply before dividing and nudge by a hair, so half-cents round up exactly like the server does (9.50 at 15% is 8.08).
  return Math.round(list * (100 - discountPct) + 1e-9) / 100;
}

/** "30 Sep 2026, 18:16" in the visitor's own time zone. */
export function formatDateTime(iso: string, lang = pageLang()): string {
  return formatDate(new Date(iso), lang, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** A calendar date ("2026-10-28") as "28 Oct 2026", read as a date, not shifted by the visitor's time zone. */
export function formatDay(isoDate: string, lang = pageLang()): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return formatDate(new Date(Date.UTC(y, m - 1, d)), lang, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** The day of a moment in time ("2026-10-28T21:30:00Z") without the hour, for tables where the hour only takes space. */
export function formatDayOf(iso: string, lang = pageLang()): string {
  return formatDate(new Date(iso), lang, { day: "numeric", month: "short", year: "numeric" });
}
