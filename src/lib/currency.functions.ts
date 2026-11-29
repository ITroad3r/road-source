import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { parseExchangeRates, type ExchangeRates } from "./currency";

let cached: { fetchedAt: number; value: ExchangeRates } | undefined;
export const getExchangeRates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<ExchangeRates | null> => {
    if (cached && Date.now() - cached.fetchedAt < 3_600_000) return cached.value;
    try {
      const response = await fetch("https://open.er-api.com/v6/latest/MAD", { signal: AbortSignal.timeout(8000) });
      if (!response.ok) return null;
      const value = parseExchangeRates(await response.json());
      cached = { fetchedAt: Date.now(), value };
      return value;
    } catch { return null; }
  });