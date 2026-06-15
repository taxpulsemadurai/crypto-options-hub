import { useQuery } from "@tanstack/react-query";
import {
  fetchOptionInstruments,
  fetchOptionSummaries,
  type DeribitInstrument,
  type DeribitSummaryEntry,
} from "@/services/api";

/** Live options instruments — Binance Options first, Deribit fallback. */
export function useInstruments(currency: "BTC" | "ETH") {
  return useQuery<DeribitInstrument[]>({
    queryKey: ["optionInstruments", currency],
    queryFn: () => fetchOptionInstruments(currency),
    staleTime: 2 * 60_000,       // Instruments list changes slowly
    refetchInterval: 5 * 60_000, // Refresh every 5min
    retry: 1,
  });
}

/** Live options book summary (premiums + IV + greeks). */
export function useBookSummary(currency: "BTC" | "ETH") {
  return useQuery<DeribitSummaryEntry[]>({
    queryKey: ["optionSummary", currency],
    queryFn: () => fetchOptionSummaries(currency),
    staleTime: 20_000,
    refetchInterval: 30_000,
    retry: 1,
  });
}
