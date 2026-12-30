/**
 * Dates in the visitor's language. Russian and English come from the browser. Chrome does not know Kyrgyz and quietly
 * writes English instead ("Wed", "30 Dec"), so the Kyrgyz names are written here.
 */
export type DateLang = "en" | "ru" | "ky";

const KY_MONTHS = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
const KY_DAYS = ["Жекшемби", "Дүйшөмбү", "Шейшемби", "Шаршемби", "Бейшемби", "Жума", "Ишемби"];
const KY_DAYS_SHORT = ["Жек", "Дүй", "Шей", "Шар", "Бей", "Жума", "Ишм"];

/** What the page is written in now. */
export function pageLang(): DateLang {
  const lang = typeof document === "undefined" ? "en" : document.documentElement.lang;
  return lang === "ru" || lang === "ky" ? lang : "en";
}

export function formatDate(date: Date, lang: DateLang, options: Intl.DateTimeFormatOptions): string {
  if (lang !== "ky") return new Intl.DateTimeFormat(lang === "ru" ? "ru-RU" : "en-GB", options).format(date);
  // The numbers are taken in the wanted time zone, the words from the lists above.
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: options.timeZone, year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(date).map((p) => [p.type, p.value]),
  );
  const [y, m, d] = [Number(parts.year), Number(parts.month), Number(parts.day)];
  const out: string[] = [];
  if (options.weekday) out.push((options.weekday === "long" ? KY_DAYS : KY_DAYS_SHORT)[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]);
  if (options.day) out.push(`${d}-${options.month === "short" ? KY_MONTHS[m - 1].slice(0, 3) : KY_MONTHS[m - 1]}${options.year ? ` ${y}` : ""}`);
  if (options.hour) out.push(`${parts.hour}:${parts.minute}`);
  return out.join(", ");
}
