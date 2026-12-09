import { endOfDay, endOfMonth, endOfWeek, format, isValid, parseISO, startOfDay, startOfMonth, startOfWeek, subDays, subMonths, subWeeks } from "date-fns";

export type PeriodSearch = { period?: string; from?: string; to?: string };
export function periodSearch(s: Record<string, unknown>): PeriodSearch {
  return Object.fromEntries(["period", "from", "to"].flatMap((k) => typeof s[k] === "string" ? [[k, s[k]]] : []));
}
export function periodBounds(period: string, from?: string, to?: string, now = new Date()) {
  let start: Date;
  let end = endOfDay(now);
  if (period === "all") return null;
  if (period === "custom") {
    if (!from || !to) return null;
    const a = parseISO(from), b = parseISO(to);
    if (!isValid(a) || !isValid(b)) return null;
    start = startOfDay(a < b ? a : b);
    end = endOfDay(a < b ? b : a);
  } else if (period === "today") start = startOfDay(now);
  else if (period === "this-week") start = startOfWeek(now, { weekStartsOn: 1 });
  else if (period === "last-week") {
    start = startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
    end = endOfWeek(start, { weekStartsOn: 1 });
  } else if (period === "last-month") {
    start = startOfMonth(subMonths(now, 1)); end = endOfMonth(start);
  } else start = startOfDay(subDays(now, Math.max(1, Number(period) || 30) - 1));
  return { start: start.toISOString(), end: end.toISOString(), fromDay: format(start, "yyyy-MM-dd"), toDay: format(end, "yyyy-MM-dd") };
}
export function inPeriod(value: string | null | undefined, bounds: ReturnType<typeof periodBounds>) {
  if (!bounds) return true;
  if (!value) return false;
  const date = parseISO(value).getTime();
  return date >= Date.parse(bounds.start) && date <= Date.parse(bounds.end);
}