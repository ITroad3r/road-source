import { describe, expect, it } from "vitest";
import { inPeriod, periodBounds } from "./analytics-period";

const now = new Date(2026, 11, 9, 12);
describe("analytics periods", () => {
  it.each([30, 60, 90])("includes exactly %i calendar days", (days) => {
    const b = periodBounds(String(days), undefined, undefined, now)!;
    const start = new Date(b.start);
    expect(Math.round((new Date(b.toDay).getTime() - new Date(b.fromDay).getTime()) / 86400000) + 1).toBe(days);
    expect(inPeriod(new Date(start.getTime() - 1).toISOString(), b)).toBe(false);
  });
  it("today excludes yesterday and tomorrow", () => {
    const b = periodBounds("today", undefined, undefined, now)!;
    expect(inPeriod(new Date(2026, 11, 9, 23, 59).toISOString(), b)).toBe(true);
    expect(inPeriod(new Date(2026, 11, 8, 23, 59).toISOString(), b)).toBe(false);
    expect(inPeriod(new Date(2026, 11, 10).toISOString(), b)).toBe(false);
  });
  it("this week starts Monday and last week ends Sunday", () => {
    expect(periodBounds("this-week", undefined, undefined, now)?.fromDay).toBe("2026-12-07");
    expect(periodBounds("last-week", undefined, undefined, now)).toMatchObject({ fromDay: "2026-11-30", toDay: "2026-12-06" });
  });
  it("last 7 days includes today", () => {
    expect(periodBounds("7", undefined, undefined, now)).toMatchObject({ fromDay: "2026-12-03", toDay: "2026-12-09" });
  });
  it("custom dates include the whole final day and normalize reversed dates", () => {
    const b = periodBounds("custom", "2026-12-09", "2026-12-01")!;
    expect(inPeriod("2026-12-09T23:59:59", b)).toBe(true);
    expect(inPeriod("2026-12-10", b)).toBe(false);
    expect(inPeriod(null, b)).toBe(false);
  });
  it("last month has exact calendar boundaries", () => {
    expect(periodBounds("last-month", undefined, undefined, now)).toMatchObject({ fromDay: "2026-11-01", toDay: "2026-11-30" });
  });
});