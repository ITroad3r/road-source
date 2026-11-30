export const BASE_CURRENCY = "MAD";
export const DISPLAY_CURRENCIES = ["MAD", "EUR", "USD"] as const;
export type DisplayCurrency = (typeof DISPLAY_CURRENCIES)[number];
export type ExchangeRates = { date: string; rates: Record<string, number> };

/** Rates are foreign units per one MAD. Never mutate or relabel saved amounts. */
export function convertCurrency(amount: number, from: string | null | undefined, to: string, rates?: ExchangeRates): number {
  const source = (from || BASE_CURRENCY).toUpperCase();
  if (source === to) return amount;
  const sourceRate = source === BASE_CURRENCY ? 1 : rates?.rates[source];
  const targetRate = to === BASE_CURRENCY ? 1 : rates?.rates[to];
  if (!sourceRate || !targetRate) return NaN;
  return amount / sourceRate * targetRate;
}

export function formatMoney(amount: number, locale: string, currency = BASE_CURRENCY): string {
  return Number.isFinite(amount)
    ? new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "code", maximumFractionDigits: 2 }).format(amount).replace(/\u00a0/g, " ")
    : "—";
}

export function parseExchangeRates(value: unknown): ExchangeRates {
  if (!value || typeof value !== "object") throw new Error("Invalid rates");
  const data = value as Record<string, unknown>;
  if (data['result'] !== 'success' || data['base_code'] !== BASE_CURRENCY || typeof data['time_last_update_unix'] !== 'number') throw new Error("Invalid rates");
  const raw = data['rates'];
  if (!raw || typeof raw !== 'object') throw new Error("Invalid rates");
  const rates: Record<string, number> = {};
  for (const [code, rate] of Object.entries(raw)) {
    if (typeof rate === 'number' && Number.isFinite(rate) && rate > 0) rates[code] = rate;
  }
  if (rates['MAD'] !== 1 || !rates['EUR'] || !rates['USD']) throw new Error("Invalid rates");
  return { date: new Date(data['time_last_update_unix'] * 1000).toISOString(), rates };
}