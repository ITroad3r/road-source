import { describe, expect, it } from "vitest";
import { BASE_CURRENCY, DISPLAY_CURRENCIES, convertCurrency, parseExchangeRates } from "./currency";
import { DEFAULT_CURRENCY } from "./compensation";
const rates = { date: "2026-11-29T00:00:00Z", rates: { MAD: 1, EUR: 0.09, USD: 0.1 } };
describe("MAD monetary rules", () => {
  it("defaults app compensation and analytics to MAD", () => { expect(BASE_CURRENCY).toBe("MAD"); expect(DEFAULT_CURRENCY).toBe("MAD"); expect(DISPLAY_CURRENCIES[0]).toBe("MAD"); });
  it("offers only MAD, EUR and USD analytics displays", () => { expect([...DISPLAY_CURRENCIES]).toEqual(["MAD", "EUR", "USD"]); });
  it("converts the same MAD amount to EUR", () => { expect(convertCurrency(1000, "MAD", "EUR", rates)).toBe(90); });
  it("converts the same MAD amount to USD", () => { expect(convertCurrency(1000, "MAD", "USD", rates)).toBe(100); });
  it("normalizes historical foreign amounts to MAD before aggregating", () => { expect(convertCurrency(90, "EUR", "MAD", rates)).toBe(1000); });
  it("does not compound conversions or mutate original amounts", () => { const original = { amount: 1000 }; convertCurrency(original.amount, "MAD", "EUR", rates); expect(convertCurrency(original.amount, "MAD", "USD", rates)).toBe(100); expect(original.amount).toBe(1000); });
  it("keeps MAD usable without exchange rates and never guesses foreign rates", () => { expect(convertCurrency(1000, "MAD", "MAD")).toBe(1000); expect(convertCurrency(1000, "MAD", "EUR")).toBeNaN(); });
  it("rejects invalid provider rates", () => { expect(() => parseExchangeRates({ result: "success", base_code: "MAD", time_last_update_unix: 1, rates: { MAD: 1, EUR: -1, USD: 0.1 } })).toThrow(); });
});