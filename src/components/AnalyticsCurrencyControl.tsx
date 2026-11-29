import { Button } from "@/components/ui/button";
import { useTx } from "@/hooks/use-tx";
import { DISPLAY_CURRENCIES, type DisplayCurrency, type ExchangeRates } from "@/lib/currency";

export function AnalyticsCurrencyControl({ currency, setCurrency, rates, loading, unavailable, retry }: {
  currency: DisplayCurrency; setCurrency: (value: DisplayCurrency) => void; rates: ExchangeRates | undefined;
  loading: boolean; unavailable: boolean; retry: () => unknown;
}) {
  const { tx, locale } = useTx();
  return <div className="space-y-1.5">
    <div className="flex flex-wrap gap-1" role="group" aria-label={tx("Analytics currency", "Devise des analyses")}>
      {DISPLAY_CURRENCIES.map((code) => <Button key={code} size="sm" variant={currency === code ? "default" : "outline"} aria-pressed={currency === code} disabled={code !== "MAD" && !rates} onClick={() => setCurrency(code)}>{code}</Button>)}
    </div>
    {rates && <p className="text-xs text-muted-foreground">
      {tx("Rates dated", "Taux du")} {new Date(rates.date).toLocaleDateString(locale)} · 1 MAD = {rates.rates['EUR']} EUR / {rates.rates['USD']} USD · <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer" className="underline">ExchangeRate-API</a>
    </p>}
    {loading && <p className="text-xs text-muted-foreground">{tx("Loading exchange rates…", "Chargement des taux de change…")}</p>}
    {unavailable && <div className="flex flex-wrap items-center gap-2 text-xs text-destructive"><span>{tx("Exchange rates unavailable. Foreign-currency totals cannot be calculated.", "Taux de change indisponibles. Les totaux en devises étrangères ne peuvent pas être calculés.")}</span><Button size="sm" variant="outline" onClick={() => { void retry(); }}>{tx("Retry", "Réessayer")}</Button></div>}
  </div>;
}