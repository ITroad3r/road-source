import { describe, expect, it } from "vitest";
import { monthlyFigures, monthlySeries, summarize, isActiveOn, activeResourceCountsByClient } from "./active-resources";

const sold = (sell: number, cost: number, pay_type: "monthly" | "daily" = "monthly") => ({ pay_type, cost_amount: cost, sell_amount: sell, currency: "EUR" });

describe("active resources", () => {
  it("counts each client's resources active today, excluding past departures and future starts", () => {
    const rows = [
      { client_id: "a", start_date: "2026-01-01", end_date: null },
      { client_id: "a", start_date: "2026-12-09", end_date: null },
      { client_id: "a", start_date: "2026-01-01", end_date: "2026-12-09" },
      { client_id: "a", start_date: "2026-01-01", end_date: "2026-12-08" },
      { client_id: "a", start_date: "2026-12-10", end_date: null },
      { client_id: "b", start_date: "2026-01-01", end_date: null },
      { client_id: "c", start_date: "2026-12-10", end_date: null },
    ];
    const counts = activeResourceCountsByClient(rows, "2026-12-09");
    expect(counts).toEqual({ a: 3, b: 1 });
    expect(counts["c"] ?? 0).toBe(0);
  });
  it("profit repeats every active month: pay 100, sell 200 → 100 per month", () => {
    const rows = [{ client_id: "c", start_date: "2026-01-10", end_date: null, fin: sold(200, 100) }];
    const s = monthlySeries(rows, "2026-01", "2026-03");
    expect(s.map((p) => p.profit)).toEqual([100, 100, 100]);
    expect(summarize(s, rows, "2026-03-15").periodProfit).toBe(300);
  });
  it("daily rates count as 20 working days a month", () => {
    expect(monthlyFigures(sold(300, 180, "daily"))).toEqual({ cost: 3600, sell: 6000, profit: 2400 });
  });
  it("leavers stop counting after their end month", () => {
    const rows = [{ client_id: "c", start_date: "2026-01-01", end_date: "2026-02-10", fin: sold(200, 100) }];
    const s = monthlySeries(rows, "2026-01", "2026-03");
    expect(s.map((p) => [p.active, p.left])).toEqual([[1, 0], [1, 1], [0, 0]]);
    expect(isActiveOn(rows[0]!, "2026-02-11")).toBe(false);
  });
});

describe("resource analytics day filters", () => {
  it("Today counts only today's active resources, joins and departures and preserves monthly run-rate", () => {
    const rows = [
      { client_id: "c", start_date: "2026-12-01", end_date: "2026-12-08", fin: sold(200, 100) },
      { client_id: "c", start_date: "2026-12-09", end_date: null, fin: sold(200, 100) },
      { client_id: "c", start_date: "2026-12-10", end_date: null, fin: sold(200, 100) },
    ];
    expect(monthlySeries(rows, "2026-12", "2026-12", { fromDay: "2026-12-09", toDay: "2026-12-09" })[0]).toMatchObject({ active: 1, joined: 1, left: 0, profit: 100 });
  });
  it("Last month includes only its joins, departures and recurring financial totals", () => {
    const rows = [{ client_id: "c", start_date: "2026-11-01", end_date: "2026-11-30", fin: sold(200, 100) }];
    const series = monthlySeries(rows, "2026-11", "2026-11");
    expect(summarize(series, rows, "2026-11-30")).toMatchObject({ activeNow: 1, joined: 1, left: 1, periodProfit: 100 });
  });
});
