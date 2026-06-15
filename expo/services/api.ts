import * as SecureStore from "expo-secure-store";

const BINANCE_BASE = "https://api.binance.com/api/v3";
const DERIBIT_BASE = "https://www.deribit.com/api/v2/public";

// ─── In-memory cache ─────────────────────────────────────────────

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

const CACHE_TTL = {
  ticker: 15_000,       // 15 seconds — Binance ticker updates fast
  klines: 120_000,      // 2 minutes — candles don't change as often
  instruments: 60_000,  // 1 minute
  bookSummary: 30_000,  // 30 seconds
} as const;

function getCached<T>(key: string, ttl: number): T | null {
  const entry = cache.get(key);
  if (entry && Date.now() - entry.timestamp < ttl) {
    return entry.data as T;
  }
  return null;
}

function setCache<T>(key: string, data: T): void {
  cache.set(key, { data, timestamp: Date.now() });
}

/** Periodic cache cleanup — evict entries older than 10 minutes */
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    const cutoff = Date.now() - 600_000;
    for (const [key, entry] of cache) {
      if (entry.timestamp < cutoff) cache.delete(key);
    }
  }, 120_000);
}

// ─── Fetch helpers ────────────────────────────────────────────────

/** Generic fetch wrapper with timeout */
async function fetchJSON<T>(url: string, timeoutMs = 10_000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    }
    return res.json() as Promise<T>;
  } finally {
    clearTimeout(timer);
  }
}

/** Fetch with exponential backoff retry */
async function fetchWithRetry<T>(
  url: string,
  retries = 2,
  baseDelay = 800,
  timeoutMs = 10_000,
): Promise<T> {
  for (let i = 0; i <= retries; i++) {
    try {
      return await fetchJSON<T>(url, timeoutMs);
    } catch (err) {
      if (i === retries) throw err;
      const delay = baseDelay * Math.pow(2, i) + Math.random() * 200;
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw new Error("Unreachable");
}

/** Authenticated fetch using stored access token */
export async function fetchWithAuth(
  url: string,
  options: RequestInit = {},
): Promise<Response> {
  const accessToken = await SecureStore.getItemAsync("access_token");
  return fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
  });
}

// ─── Binance API (Live BTC/USDT & ETH/USDT) ──────────────────────

export interface BinanceTicker {
  symbol: string;
  priceChange: string;
  priceChangePercent: string;
  lastPrice: string;
  highPrice: string;
  lowPrice: string;
  volume: string;
  quoteVolume: string;
}

export interface CoinMarketData {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number;
  market_cap: number;
  market_cap_rank: number;
  total_volume: number;
  high_24h: number;
  low_24h: number;
  price_change_24h: number;
  price_change_percentage_24h: number;
  price_change_percentage_1h_in_currency: number;
  price_change_percentage_7d_in_currency: number;
  sparkline_in_7d: { price: number[] };
}

interface CoinConfig {
  id: string;
  name: string;
  binanceSymbol: string;
}

const BINANCE_SYMBOLS: Record<string, CoinConfig> = {
  bitcoin: { id: "bitcoin", name: "Bitcoin", binanceSymbol: "BTCUSDT" },
  ethereum: { id: "ethereum", name: "Ethereum", binanceSymbol: "ETHUSDT" },
};

async function fetchSingleCoinMarketData(
  info: CoinConfig,
): Promise<CoinMarketData | null> {
  const cacheKey = `ticker_${info.binanceSymbol}`;

  try {
    // Fetch ticker and klines in parallel for this coin
    const [ticker24h, klines7d] = await Promise.all([
      (async () => {
        const cached = getCached<BinanceTicker>(cacheKey, CACHE_TTL.ticker);
        if (cached) return cached;
        const data = await fetchWithRetry<BinanceTicker>(
          `${BINANCE_BASE}/ticker/24hr?symbol=${info.binanceSymbol}`,
        );
        setCache(cacheKey, data);
        return data;
      })(),
      fetchKLines7d(info.binanceSymbol),
    ]);

    const currentPrice = parseFloat(ticker24h.lastPrice);
    const priceChangePercent = parseFloat(ticker24h.priceChangePercent);
    const priceChange = parseFloat(ticker24h.priceChange);
    const high24h = parseFloat(ticker24h.highPrice);
    const low24h = parseFloat(ticker24h.lowPrice);
    const quoteVolume = parseFloat(ticker24h.quoteVolume);

    return {
      id: info.id,
      symbol: info.id === "bitcoin" ? "btc" : "eth",
      name: info.name,
      image: "",
      current_price: currentPrice,
      market_cap: 0,
      market_cap_rank: info.id === "bitcoin" ? 1 : 2,
      total_volume: quoteVolume,
      high_24h: high24h,
      low_24h: low24h,
      price_change_24h: priceChange,
      price_change_percentage_24h: priceChangePercent,
      price_change_percentage_1h_in_currency: 0,
      price_change_percentage_7d_in_currency: 0,
      sparkline_in_7d: { price: klines7d },
    };
  } catch (err) {
    console.error(`Failed to fetch Binance data for ${info.id}:`, err);
    return null;
  }
}

/** Fetch market data for multiple coins in true parallel — all coins fetched simultaneously */
export async function fetchMarketData(coinIds: string[]): Promise<CoinMarketData[]> {
  const configs = coinIds
    .map((id) => BINANCE_SYMBOLS[id])
    .filter((c): c is CoinConfig => !!c);

  const results = await Promise.all(
    configs.map((cfg) => fetchSingleCoinMarketData(cfg)),
  );

  return results.filter((r): r is CoinMarketData => r !== null);
}

async function fetchKLines7d(symbol: string): Promise<number[]> {
  const cacheKey = `klines_7d_${symbol}`;
  const cached = getCached<number[]>(cacheKey, CACHE_TTL.klines);
  if (cached) return cached;

  try {
    const raw = await fetchWithRetry<(string | number)[][]>(
      `${BINANCE_BASE}/klines?symbol=${symbol}&interval=4h&limit=42`,
      1,  // 1 retry for klines
      500,
      8_000,
    );
    const prices = raw.map((k) => parseFloat(k[4] as string));
    setCache(cacheKey, prices);
    return prices;
  } catch {
    return [];
  }
}

// ─── Binance OHLCV (Candlestick Data) ─────────────────────────────

export interface OHLCVData {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

const INTERVAL_MAP: Record<number, string> = {
  1: "1h",
  7: "4h",
  30: "1d",
  90: "1d",
};

export async function fetchOHLCV(
  coinId: string,
  days: number,
): Promise<OHLCVData[]> {
  const info = BINANCE_SYMBOLS[coinId];
  if (!info) return [];

  const interval = INTERVAL_MAP[days] ?? "1d";
  const limit = days <= 1 ? 24 : days <= 7 ? 42 : days <= 30 ? 30 : 90;
  const cacheKey = `ohlcv_${info.binanceSymbol}_${interval}_${limit}`;

  const cached = getCached<OHLCVData[]>(cacheKey, CACHE_TTL.klines);
  if (cached) return cached;

  try {
    const raw = await fetchWithRetry<(string | number)[][]>(
      `${BINANCE_BASE}/klines?symbol=${info.binanceSymbol}&interval=${interval}&limit=${limit}`,
    );

    const data = raw.map((k) => ({
      timestamp: k[0] as number,
      open: parseFloat(k[1] as string),
      high: parseFloat(k[2] as string),
      low: parseFloat(k[3] as string),
      close: parseFloat(k[4] as string),
    }));

    setCache(cacheKey, data);
    return data;
  } catch {
    return [];
  }
}

// ─── Deribit Options API ──────────────────────────────────────────

export interface DeribitInstrument {
  instrument_name: string;
  kind: string;
  expiration_timestamp: number;
  strike: number;
  option_type: "call" | "put";
  min_trade_amount: number;
  tick_size: number;
  settlement_period: string;
  is_active: boolean;
  creation_timestamp: number;
}

export interface DeribitInstrumentResult {
  result: DeribitInstrument[];
}

export async function fetchInstruments(
  currency: "BTC" | "ETH",
): Promise<DeribitInstrument[]> {
  const cacheKey = `instruments_${currency}`;
  const cached = getCached<DeribitInstrument[]>(cacheKey, CACHE_TTL.instruments);
  if (cached) return cached;

  const data = await fetchWithRetry<DeribitInstrumentResult>(
    `${DERIBIT_BASE}/get_instruments?currency=${currency}&kind=option&expired=false`,
  );
  setCache(cacheKey, data.result);
  return data.result;
}

export interface DeribitSummaryEntry {
  instrument_name: string;
  open_interest: number;
  last: number;
  mark_price: number;
  bid_price: number;
  ask_price: number;
  volume: number;
  volume_usd: number;
  low: number;
  high: number;
  change_price: number;
  /** Implied volatility (mark) — populated from Binance Options mark data */
  mark_iv?: number;
  delta?: number;
  gamma?: number;
  theta?: number;
  vega?: number;
}

export interface DeribitBookSummary {
  result: DeribitSummaryEntry[];
}

export async function fetchBookSummary(
  currency: "BTC" | "ETH",
): Promise<DeribitSummaryEntry[]> {
  const cacheKey = `bookSummary_${currency}`;
  const cached = getCached<DeribitSummaryEntry[]>(cacheKey, CACHE_TTL.bookSummary);
  if (cached) return cached;

  const data = await fetchWithRetry<DeribitBookSummary>(
    `${DERIBIT_BASE}/get_book_summary_by_currency?currency=${currency}&kind=option`,
    1,   // 1 retry
    600,
    8_000,
  );
  setCache(cacheKey, data.result);
  return data.result;
}

export interface DeribitTicker {
  instrument_name: string;
  open_interest: number;
  last_price: number;
  mark_price: number;
  index_price: number;
  best_bid_price: number;
  best_ask_price: number;
  volume: number;
  volume_usd: number;
}

export interface DeribitTickerResult {
  result: DeribitTicker;
}

export async function fetchTicker(
  instrumentName: string,
): Promise<DeribitTicker> {
  const data = await fetchWithRetry<DeribitTickerResult>(
    `${DERIBIT_BASE}/ticker?instrument_name=${instrumentName}`,
  );
  return data.result;
}

// Note: Binance European Options (eapi.binance.com) was shut down.
// We use Deribit directly as the primary options data source.

/**
 * Unified options instrument feed — uses Deribit directly.
 */
export async function fetchOptionInstruments(
  currency: "BTC" | "ETH",
): Promise<DeribitInstrument[]> {
  return fetchInstruments(currency);
}

/**
 * Unified options summary feed — uses Deribit directly.
 */
export async function fetchOptionSummaries(
  currency: "BTC" | "ETH",
): Promise<DeribitSummaryEntry[]> {
  return fetchBookSummary(currency);
}

/**
 * Simplified seller (writer) initial margin estimate per contract, modeled on
 * Binance's options margin formula:
 *   margin = markPrice + max(spot * 0.15 - OTM, spot * 0.10)
 */
export function computeSellerMargin(params: {
  optionType: "call" | "put";
  strike: number;
  spot: number;
  markPrice: number;
}): number {
  const { optionType, strike, spot, markPrice } = params;
  if (spot <= 0) return markPrice;
  const otm =
    optionType === "call"
      ? Math.max(strike - spot, 0)
      : Math.max(spot - strike, 0);
  return markPrice + Math.max(spot * 0.15 - otm, spot * 0.1);
}
