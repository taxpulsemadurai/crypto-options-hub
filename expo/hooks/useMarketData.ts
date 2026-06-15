import { useQuery } from "@tanstack/react-query";
import { fetchMarketData, fetchOHLCV, type CoinMarketData, type OHLCVData } from "@/services/api";

const COINS = ["bitcoin", "ethereum"];

/** Returns live market data with dataUpdatedAt for accurate "Last Updated" display */
export function useMarketData() {
  return useQuery<CoinMarketData[]>({
    queryKey: ["marketData", COINS],
    queryFn: () => fetchMarketData(COINS),
    refetchInterval: 30_000,   // Poll every 30s (was 10s — reduced API load)
    staleTime: 15_000,         // Data considered fresh for 15s (was 5s)
    gcTime: 5 * 60_000,        // Keep in cache for 5 minutes
    placeholderData: (prev) => prev, // Show previous data while refetching
    retry: 2,
    retryDelay: (attempt) => Math.min(800 * Math.pow(2, attempt), 4000),
  });
}

export function useOHLCV(coinId: string, days: number) {
  return useQuery<OHLCVData[]>({
    queryKey: ["ohlcv", coinId, days],
    queryFn: () => fetchOHLCV(coinId, days),
    staleTime: 5 * 60_000,     // OHLCV data is historical — 5min stale time
    gcTime: 10 * 60_000,       // Keep longer since it rarely changes
    enabled: !!coinId,
    retry: 1,
  });
}
