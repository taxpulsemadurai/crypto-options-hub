import type { OHLCVData } from "./api";

// ─── Put-Call Ratio ──────────────────────────────────────────────

export interface PCRData {
  ratio: number;
  totalCallOI: number;
  totalPutOI: number;
  sentiment: "bullish" | "bearish" | "neutral";
}

export function calculatePCR(
  callOpenInterest: number,
  putOpenInterest: number,
): PCRData {
  if (putOpenInterest === 0) return { ratio: 0, totalCallOI: callOpenInterest, totalPutOI: putOpenInterest, sentiment: "bullish" };
  const ratio = callOpenInterest / putOpenInterest;

  let sentiment: PCRData["sentiment"];
  if (ratio > 0.7) sentiment = "bullish";
  else if (ratio < 0.4) sentiment = "bearish";
  else sentiment = "neutral";

  return { ratio, totalCallOI: callOpenInterest, totalPutOI: putOpenInterest, sentiment };
}

// ─── Support & Resistance ────────────────────────────────────────

export interface SRLevel {
  price: number;
  type: "support" | "resistance";
  strength: "strong" | "moderate" | "weak";
  touches: number;
}

export function calculateSupportResistance(
  ohlcv: OHLCVData[],
  currentPrice: number,
): SRLevel[] {
  if (ohlcv.length < 20) return [];

  const pivotPeriod = 14;
  const levels: SRLevel[] = [];
  const highs = ohlcv.map((c) => c.high);
  const lows = ohlcv.map((c) => c.low);

  for (let i = pivotPeriod; i < highs.length - pivotPeriod; i++) {
    const isPivotHigh = highs.slice(i - pivotPeriod, i + pivotPeriod + 1).every(
      (v, idx) => idx === pivotPeriod || v <= highs[i],
    );
    if (isPivotHigh && highs[i] > currentPrice) {
      const existing = levels.find(
        (l) => l.type === "resistance" && Math.abs(l.price - highs[i]) / currentPrice < 0.02,
      );
      if (existing) {
        existing.touches++;
        existing.strength = existing.touches >= 3 ? "strong" : existing.touches >= 2 ? "moderate" : "weak";
      } else {
        levels.push({ price: highs[i], type: "resistance", strength: "weak", touches: 1 });
      }
    }
  }

  for (let i = pivotPeriod; i < lows.length - pivotPeriod; i++) {
    const isPivotLow = lows.slice(i - pivotPeriod, i + pivotPeriod + 1).every(
      (v, idx) => idx === pivotPeriod || v >= lows[i],
    );
    if (isPivotLow && lows[i] < currentPrice) {
      const existing = levels.find(
        (l) => l.type === "support" && Math.abs(l.price - lows[i]) / currentPrice < 0.02,
      );
      if (existing) {
        existing.touches++;
        existing.strength = existing.touches >= 3 ? "strong" : existing.touches >= 2 ? "moderate" : "weak";
      } else {
        levels.push({ price: lows[i], type: "support", strength: "weak", touches: 1 });
      }
    }
  }

  return levels.sort((a, b) => b.price - a.price);
}

// ─── Open Interest Analysis ───────────────────────────────────────

export interface OIAnalysis {
  totalOI: number;
  callOI: number;
  putOI: number;
  maxPain: number;
  callWall: { strike: number; oi: number };
  putWall: { strike: number; oi: number };
}

export function analyzeOpenInterest(
  callStrikes: { strike: number; oi: number }[],
  putStrikes: { strike: number; oi: number }[],
): OIAnalysis {
  const totalCallOI = callStrikes.reduce((s, c) => s + c.oi, 0);
  const totalPutOI = putStrikes.reduce((s, c) => s + c.oi, 0);

  const callWall = callStrikes.reduce((a, b) => (b.oi > a.oi ? b : a), { strike: 0, oi: 0 });
  const putWall = putStrikes.reduce((a, b) => (b.oi > a.oi ? b : a), { strike: 0, oi: 0 });

  const allStrikes = new Set([
    ...callStrikes.map((c) => c.strike),
    ...putStrikes.map((c) => c.strike),
  ]);
  let maxPain = 0;
  let minPainValue = Infinity;
  for (const strike of allStrikes) {
    let pain = 0;
    for (const c of callStrikes) {
      if (strike > c.strike) pain += (strike - c.strike) * c.oi;
    }
    for (const p of putStrikes) {
      if (strike < p.strike) pain += (p.strike - strike) * p.oi;
    }
    if (pain < minPainValue) {
      minPainValue = pain;
      maxPain = strike;
    }
  }

  return {
    totalOI: totalCallOI + totalPutOI,
    callOI: totalCallOI,
    putOI: totalPutOI,
    maxPain,
    callWall,
    putWall,
  };
}

// ─── Max Pain Indicator ──────────────────────────────────────────

export interface MaxPainData {
  maxPain: number;
  currentPrice: number;
  distancePercent: number;
  direction: "above" | "below" | "at";
  implication: string;
  signal: "bullish" | "bearish" | "neutral";
}

export function analyzeMaxPain(
  maxPainStrike: number,
  currentPrice: number,
): MaxPainData {
  const diff = maxPainStrike - currentPrice;
  const pct = (diff / currentPrice) * 100;
  const absPct = Math.abs(pct);

  let direction: MaxPainData["direction"];
  if (absPct < 0.5) direction = "at";
  else direction = diff > 0 ? "above" : "below";

  let signal: MaxPainData["signal"];
  if (direction === "at") signal = "neutral";
  else if (direction === "above") signal = "bullish";
  else signal = "bearish";

  let implication: string;
  if (direction === "above") {
    implication = absPct < 2
      ? "Price likely to rise toward Max Pain — bullish expiry bias"
      : "Strong upward magnet — significant bullish pressure expected";
  } else if (direction === "below") {
    implication = absPct < 2
      ? "Price likely to dip toward Max Pain — bearish expiry bias"
      : "Strong downward magnet — significant bearish pressure expected";
  } else {
    implication = "Price is at Max Pain — pin risk, expect consolidation near this level";
  }

  return { maxPain: maxPainStrike, currentPrice, distancePercent: pct, direction, implication, signal };
}

// ─── Support & Resistance Signal ─────────────────────────────────

export interface SRSignalData {
  nearestSupport: { price: number; distancePercent: number; strength: string } | null;
  nearestResistance: { price: number; distancePercent: number; strength: string } | null;
  biasPercent: number;
  signal: "bullish" | "bearish" | "neutral";
  implication: string;
  supportLevels: SRLevel[];
  resistanceLevels: SRLevel[];
}

export function calculateSRSignal(
  srLevels: SRLevel[],
  currentPrice: number,
): SRSignalData {
  const supportLevels = srLevels
    .filter((l) => l.type === "support" && l.price < currentPrice)
    .sort((a, b) => b.price - a.price);
  const resistanceLevels = srLevels
    .filter((l) => l.type === "resistance" && l.price > currentPrice)
    .sort((a, b) => a.price - b.price);

  const nearestSupport = supportLevels[0] ?? null;
  const nearestResistance = resistanceLevels[0] ?? null;

  // Compute bias: positive = bullish (strong support close), negative = bearish (strong resistance close)
  let biasScore = 0;

  if (nearestSupport) {
    const distPct = ((currentPrice - nearestSupport.price) / currentPrice) * 100;
    const strengthWeight = nearestSupport.strength === "strong" ? 3 : nearestSupport.strength === "moderate" ? 2 : 1;
    // Closer to strong support = more bullish
    biasScore += Math.max(0, (5 - Math.min(5, distPct))) * strengthWeight;
  }

  if (nearestResistance) {
    const distPct = ((nearestResistance.price - currentPrice) / currentPrice) * 100;
    const strengthWeight = nearestResistance.strength === "strong" ? 3 : nearestResistance.strength === "moderate" ? 2 : 1;
    // Closer to strong resistance = more bearish
    biasScore -= Math.max(0, (5 - Math.min(5, distPct))) * strengthWeight;
  }

  // Multiple support levels stacking = stronger bullish bias
  if (supportLevels.length >= 3) biasScore += 4;
  else if (supportLevels.length >= 2) biasScore += 2;

  // Multiple resistance levels stacking = stronger bearish bias
  if (resistanceLevels.length >= 3) biasScore -= 4;
  else if (resistanceLevels.length >= 2) biasScore -= 2;

  const biasPercent = Math.max(-100, Math.min(100, biasScore * 5));

  let signal: SRSignalData["signal"];
  let implication: string;

  if (biasPercent >= 25) {
    signal = "bullish";
    if (nearestSupport) {
      implication = `Price is near strong support at $${nearestSupport.price.toLocaleString()} (${((currentPrice - nearestSupport.price) / currentPrice * 100).toFixed(1)}% below) — favorable for long entries with a stop-loss beneath this level`;
    } else {
      implication = "Multiple support levels below — bullish structure favors buying dips";
    }
  } else if (biasPercent <= -25) {
    signal = "bearish";
    if (nearestResistance) {
      implication = `Price is approaching resistance at $${nearestResistance.price.toLocaleString()} (${((nearestResistance.price - currentPrice) / currentPrice * 100).toFixed(1)}% above) — favorable for short entries or selling near this level`;
    } else {
      implication = "Multiple resistance levels above — bearish structure favors selling rallies";
    }
  } else {
    signal = "neutral";
    if (nearestSupport && nearestResistance) {
      const supportDist = ((currentPrice - nearestSupport.price) / currentPrice) * 100;
      const resistanceDist = ((nearestResistance.price - currentPrice) / currentPrice) * 100;
      implication = `Price is range-bound between support at $${nearestSupport.price.toLocaleString()} (${supportDist.toFixed(1)}% below) and resistance at $${nearestResistance.price.toLocaleString()} (${resistanceDist.toFixed(1)}% above) — wait for a breakout`;
    } else {
      implication = "No clear S/R bias — wait for levels to develop";
    }
  }

  return {
    nearestSupport: nearestSupport ? { price: nearestSupport.price, distancePercent: ((currentPrice - nearestSupport.price) / currentPrice) * 100, strength: nearestSupport.strength } : null,
    nearestResistance: nearestResistance ? { price: nearestResistance.price, distancePercent: ((nearestResistance.price - currentPrice) / currentPrice) * 100, strength: nearestResistance.strength } : null,
    biasPercent,
    signal,
    implication,
    supportLevels,
    resistanceLevels,
  };
}

// ─── Implied Volatility (IV) ─────────────────────────────────────

export interface IVData {
  currentIV: number;
  ivPercentile: number;
  ivRank: "low" | "normal" | "high" | "extreme";
  avgIV: number;
  signal: "bullish_iv" | "bearish_iv" | "neutral";
  implication: string;
}

export function calculateImpliedVolatility(
  ohlcv: OHLCVData[],
  currentPrice: number,
): IVData {
  if (ohlcv.length < 20) {
    return {
      currentIV: 0, ivPercentile: 50, ivRank: "normal", avgIV: 0,
      signal: "neutral", implication: "Insufficient data for IV calculation",
    };
  }

  // Calculate historical volatility (annualized) as IV proxy
  const closes = ohlcv.map((c) => c.close);
  const logReturns: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    logReturns.push(Math.log(closes[i] / closes[i - 1]));
  }

  const mean = logReturns.reduce((s, r) => s + r, 0) / logReturns.length;
  const variance = logReturns.reduce((s, r) => s + (r - mean) ** 2, 0) / (logReturns.length - 1);
  const dailyVol = Math.sqrt(variance);
  const annualizedVol = dailyVol * Math.sqrt(365);

  // Build rolling 20-period IV history for percentile calculation
  const ivHistory: number[] = [];
  for (let i = 20; i < closes.length; i++) {
    const windowLogReturns: number[] = [];
    for (let j = i - 19; j <= i; j++) {
      windowLogReturns.push(Math.log(closes[j] / closes[j - 1]));
    }
    const wMean = windowLogReturns.reduce((s, r) => s + r, 0) / windowLogReturns.length;
    const wVar = windowLogReturns.reduce((s, r) => s + (r - wMean) ** 2, 0) / (windowLogReturns.length - 1);
    ivHistory.push(Math.sqrt(wVar) * Math.sqrt(365));
  }

  const avgIV = ivHistory.length > 0
    ? ivHistory.reduce((s, v) => s + v, 0) / ivHistory.length
    : annualizedVol;

  // Percentile: how many historical IV values are below current
  const belowCount = ivHistory.filter((v) => v < annualizedVol).length;
  const ivPercentile = ivHistory.length > 0 ? (belowCount / ivHistory.length) * 100 : 50;

  let ivRank: IVData["ivRank"];
  if (ivPercentile >= 85) ivRank = "extreme";
  else if (ivPercentile >= 70) ivRank = "high";
  else if (ivPercentile >= 30) ivRank = "normal";
  else ivRank = "low";

  let signal: IVData["signal"];
  if (ivRank === "high" || ivRank === "extreme") signal = "bearish_iv";
  else if (ivRank === "low") signal = "bullish_iv";
  else signal = "neutral";

  let implication: string;
  if (ivRank === "extreme") implication = "IV extremely elevated — option premiums expensive, favorable for sellers";
  else if (ivRank === "high") implication = "IV above normal — options costly, consider credit spreads or selling strategies";
  else if (ivRank === "low") implication = "IV below average — options cheap, ideal for buyers (long calls/puts)";
  else implication = "IV near historical average — fairly priced options, balanced strategies";

  return {
    currentIV: annualizedVol * 100,
    ivPercentile,
    ivRank,
    avgIV: avgIV * 100,
    signal,
    implication,
  };
}

// ─── Timeframe categories ────────────────────────────────────────

export type Timeframe = "1m" | "3m" | "5m" | "15m" | "30m" | "45m" | "1h" | "2h" | "3h" | "4h" | "1D" | "2D";

export interface TimeframeInfo {
  label: string;
  minutes: number;
  group: "scalp" | "intraday" | "swing";
}

export const TIMEFRAMES: Record<Timeframe, TimeframeInfo> = {
  "1m":  { label: "1m",  minutes: 1,  group: "scalp" },
  "3m":  { label: "3m",  minutes: 3,  group: "scalp" },
  "5m":  { label: "5m",  minutes: 5,  group: "scalp" },
  "15m": { label: "15m", minutes: 15, group: "intraday" },
  "30m": { label: "30m", minutes: 30, group: "intraday" },
  "45m": { label: "45m", minutes: 45, group: "intraday" },
  "1h":  { label: "1h",  minutes: 60, group: "intraday" },
  "2h":  { label: "2h",  minutes: 120, group: "intraday" },
  "3h":  { label: "3h",  minutes: 180, group: "intraday" },
  "4h":  { label: "4h",  minutes: 240, group: "intraday" },
  "1D":  { label: "1D",  minutes: 1440, group: "swing" },
  "2D":  { label: "2D",  minutes: 2880, group: "swing" },
};

export const TIMEFRAME_LIST: Timeframe[] = [
  "1m", "3m", "5m", "15m", "30m", "45m", "1h", "2h", "3h", "4h", "1D", "2D",
];

// ─── Signal Generation ────────────────────────────────────────────

export type SignalType = "strong_buy" | "buy" | "neutral" | "sell" | "strong_sell";

export interface TradingSignal {
  type: SignalType;
  label: string;
  description: string;
  confidence: number;
  reasons: string[];
  forBuyers: boolean;
  timeframe?: Timeframe;
}

export function generateBuyerSignal(
  pcr: PCRData,
  srLevels: SRLevel[],
  oi: OIAnalysis,
  currentPrice: number,
  iv?: IVData,
  timeframe?: Timeframe,
): TradingSignal {
  const reasons: string[] = [];
  let score = 50;

  // Timeframe adjustment
  const tfInfo = timeframe ? TIMEFRAMES[timeframe] : null;
  if (tfInfo) {
    reasons.push(`Analysis for ${tfInfo.label} timeframe — ${tfInfo.group === "scalp" ? "scalping mode" : tfInfo.group === "intraday" ? "intraday trend" : "swing trade"}`);
  }

  // PCR analysis for buyers
  if (pcr.sentiment === "bullish") { score += 15; reasons.push("PCR indicates bullish sentiment — buyers dominating"); }
  else if (pcr.sentiment === "bearish") { score -= 15; reasons.push("PCR indicates bearish sentiment — sellers dominating"); }

  // IV analysis
  if (iv) {
    if (iv.ivRank === "low") {
      score += 12;
      reasons.push(`IV at ${iv.ivPercentile.toFixed(0)}th percentile — options cheap, favorable for buyers`);
    } else if (iv.ivRank === "high" || iv.ivRank === "extreme") {
      score -= 10;
      reasons.push(`IV elevated (${iv.ivPercentile.toFixed(0)}th percentile) — options expensive, buyer beware`);
    }
  }

  // S/R analysis
  const nearestSupport = srLevels
    .filter((l) => l.type === "support" && l.price < currentPrice)
    .sort((a, b) => b.price - a.price)[0];
  const nearestResistance = srLevels
    .filter((l) => l.type === "resistance" && l.price > currentPrice)
    .sort((a, b) => a.price - b.price)[0];

  if (nearestSupport) {
    const dist = ((currentPrice - nearestSupport.price) / currentPrice) * 100;
    if (dist < 2 && nearestSupport.strength === "strong") {
      score += 15;
      reasons.push(`Strong support at $${nearestSupport.price.toLocaleString()} (${dist.toFixed(1)}% below)`);
    } else if (dist < 5 && nearestSupport.strength !== "weak") {
      score += 8;
      reasons.push(`Support at $${nearestSupport.price.toLocaleString()} — potential entry zone`);
    }
  }

  if (nearestResistance) {
    const dist = ((nearestResistance.price - currentPrice) / currentPrice) * 100;
    if (dist < 2) {
      score -= 10;
      reasons.push(`Near strong resistance at $${nearestResistance.price.toLocaleString()} — limited upside`);
    }
  }

  // Max Pain analysis
  if (oi.maxPain > 0) {
    const painDist = ((oi.maxPain - currentPrice) / currentPrice) * 100;
    if (painDist > 0 && painDist < 5) {
      score += 10;
      reasons.push(`Max Pain above current price ($${oi.maxPain.toLocaleString()}) — bullish expiry bias`);
    } else if (painDist < 0 && painDist > -5) {
      score -= 10;
      reasons.push(`Max Pain below current price ($${oi.maxPain.toLocaleString()}) — bearish expiry bias`);
    }
  }

  // Call wall
  if (oi.callWall.strike > currentPrice) {
    const wallDist = ((oi.callWall.strike - currentPrice) / currentPrice) * 100;
    if (wallDist > 0 && wallDist < 10) {
      score += 5;
      reasons.push(`Call wall at $${oi.callWall.strike.toLocaleString()} — upside target`);
    }
  }

  // Timeframe-specific adjustments
  if (tfInfo?.group === "scalp") {
    score = Math.round(score * 0.85); // less reliable on short timeframes
  } else if (tfInfo?.group === "swing") {
    score = Math.round(score * 1.1); // more reliable on longer timeframes
  }

  const type: SignalType =
    score >= 75 ? "strong_buy" : score >= 60 ? "buy" : score <= 25 ? "strong_sell" : score <= 40 ? "sell" : "neutral";

  const labels: Record<SignalType, string> = {
    strong_buy: "Strong Buy Signal",
    buy: "Buy Signal",
    neutral: "Neutral / Wait",
    sell: "Sell Signal",
    strong_sell: "Strong Sell Signal",
  };

  return {
    type,
    label: labels[type],
    description: type === "strong_buy" || type === "buy"
      ? "Favorable conditions for long call options — bullish indicators aligned"
      : type === "strong_sell" || type === "sell"
        ? "Bearish conditions — consider put options or staying sidelined"
        : "Mixed signals — wait for clearer market direction",
    confidence: Math.min(100, Math.max(0, score)),
    reasons,
    forBuyers: true,
    timeframe,
  };
}

export function generateSellerSignal(
  pcr: PCRData,
  srLevels: SRLevel[],
  oi: OIAnalysis,
  currentPrice: number,
  iv?: IVData,
  timeframe?: Timeframe,
): TradingSignal {
  const reasons: string[] = [];
  let score = 50;

  const tfInfo = timeframe ? TIMEFRAMES[timeframe] : null;
  if (tfInfo) {
    reasons.push(`Analysis for ${tfInfo.label} timeframe — ${tfInfo.group === "scalp" ? "scalping mode" : tfInfo.group === "intraday" ? "intraday trend" : "swing trade"}`);
  }

  // PCR — inverted for sellers
  if (pcr.sentiment === "bearish") { score += 15; reasons.push("High put interest — favorable for option sellers (collect premium)"); }
  else if (pcr.sentiment === "bullish") { score -= 10; reasons.push("Call-heavy market — selling premium carries more risk"); }

  // IV analysis for sellers
  if (iv) {
    if (iv.ivRank === "high" || iv.ivRank === "extreme") {
      score += 15;
      reasons.push(`IV elevated (${iv.ivPercentile.toFixed(0)}th percentile) — expensive premiums, excellent for sellers`);
    } else if (iv.ivRank === "low") {
      score -= 8;
      reasons.push("IV below average — premiums are cheap, less reward for sellers");
    }
  }

  // S/R for sellers
  const nearestResistance = srLevels
    .filter((l) => l.type === "resistance" && l.price > currentPrice)
    .sort((a, b) => a.price - b.price)[0];

  if (nearestResistance && nearestResistance.strength === "strong") {
    const dist = ((nearestResistance.price - currentPrice) / currentPrice) * 100;
    if (dist < 5) {
      score += 15;
      reasons.push(`Strong resistance at $${nearestResistance.price.toLocaleString()} — ideal for selling calls`);
    }
  }

  // High OI benefits sellers (theta decay)
  if (oi.totalOI > 100_000) {
    score += 10;
    reasons.push("High open interest — ample liquidity for selling premium");
  }

  // Max Pain for sellers
  if (oi.maxPain > 0) {
    const painDist = ((oi.maxPain - currentPrice) / currentPrice) * 100;
    if (Math.abs(painDist) < 3) {
      score += 10;
      reasons.push(`Price near Max Pain ($${oi.maxPain.toLocaleString()}) — favorable for theta strategies`);
    }
  }

  // Put wall for cash-secured puts
  if (oi.putWall.strike < currentPrice) {
    const wallDist = ((currentPrice - oi.putWall.strike) / currentPrice) * 100;
    if (wallDist > 0 && wallDist < 15) {
      score += 8;
      reasons.push(`Put wall at $${oi.putWall.strike.toLocaleString()} — potential support for selling puts`);
    }
  }

  if (tfInfo?.group === "scalp") score = Math.round(score * 0.85);
  else if (tfInfo?.group === "swing") score = Math.round(score * 1.1);

  const type: SignalType =
    score >= 75 ? "strong_buy" : score >= 60 ? "buy" : score <= 25 ? "strong_sell" : score <= 40 ? "sell" : "neutral";

  const labels: Record<SignalType, string> = {
    strong_buy: "Strong Sell Signal",
    buy: "Favorable to Sell",
    neutral: "Neutral / Wait",
    sell: "Avoid Selling",
    strong_sell: "Do Not Sell",
  };

  const descriptions: Record<SignalType, string> = {
    strong_buy: "Excellent conditions for selling options — high probability of profit from premium decay",
    buy: "Favorable for selling premium — manage risk carefully",
    neutral: "Mixed conditions — selective selling only",
    sell: "Risk of assignment high — avoid naked selling",
    strong_sell: "Dangerous to sell options — high probability of being assigned",
  };

  return {
    type,
    label: labels[type],
    description: descriptions[type],
    confidence: Math.min(100, Math.max(0, score)),
    reasons,
    forBuyers: false,
    timeframe,
  };
}
