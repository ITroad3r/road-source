import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getExchangeRates } from "@/lib/currency.functions";
import { convertCurrency, formatMoney, type DisplayCurrency } from "@/lib/currency";
import { useTx } from "./use-tx";

export function useAnalyticsCurrency(enabled = true) {
  const { locale } = useTx();
  const [currency, setCurrency] = useState<DisplayCurrency>("MAD");
  const fetchRates = useServerFn(getExchangeRates);
  const query = useQuery({ queryKey: ["exchange-rates", "MAD"], queryFn: () => fetchRates(), enabled, staleTime: 3_600_000, refetchInterval: 3_600_000 });
  const rates = query.data ?? undefined;
  const toMad = (value: number, source?: string | null) => convertCurrency(value, source, "MAD", rates);
  const convert = (value: number) => convertCurrency(value, "MAD", currency, rates);
  const money = (value: number) => formatMoney(convert(value), locale, currency);
  return { currency, setCurrency, rates, loading: query.isLoading, unavailable: !query.isLoading && !rates, retry: () => query.refetch(), toMad, convert, money };
}