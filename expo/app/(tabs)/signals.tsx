import { useState, useMemo, useCallback, memo } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  Platform,
} from "react-native";
import { useBookSummary } from "@/hooks/useOptionsData";
import { useMarketData, useOHLCV } from "@/hooks/useMarketData";
import { useDebouncedCallback } from "@/hooks/useDebounce";
import SignalCard from "@/components/SignalCard";
import { SignalCardSkeleton, PriceBannerSkeleton, IndicatorCardSkeleton } from "@/components/SkeletonLoader";
import { useTheme } from "@/hooks/useTheme";
import {
  calculatePCR,
  calculateSupportResistance,
  analyzeOpenInterest,
  analyzeMaxPain,
  calculateImpliedVolatility,
  calculateSRSignal,
  type SRSignalData,
  generateBuyerSignal,
  generateSellerSignal,
  TIMEFRAMES,
  TIMEFRAME_LIST,
  type Timeframe,
} from "@/services/indicators";
import type { ColorPalette } from "@/constants/colors";
import type { DeribitSummaryEntry } from "@/services/api";

type CoinTab = "BTC" | "ETH";
type Perspective = "buyer" | "seller";

interface StrikeOI {
  strike: number;
  oi: number;
}

interface FilteredOptions {
  calls: DeribitSummaryEntry[];
  puts: DeribitSummaryEntry[];
  callStrikes: StrikeOI[];
  putStrikes: StrikeOI[];
}

function filterOptions(summary: DeribitSummaryEntry[]): FilteredOptions {
  const calls: DeribitSummaryEntry[] = [];
  const puts: DeribitSummaryEntry[] = [];
  const callStrikes: StrikeOI[] = [];
  const putStrikes: StrikeOI[] = [];

  for (const s of summary) {
    if (s.instrument_name.includes("-C")) {
      calls.push(s);
      callStrikes.push({
        strike: parseFloat(s.instrument_name.split("-")[2]) || 0,
        oi: s.open_interest || 0,
      });
    } else if (s.instrument_name.includes("-P")) {
      puts.push(s);
      putStrikes.push({
        strike: parseFloat(s.instrument_name.split("-")[2]) || 0,
        oi: s.open_interest || 0,
      });
    }
  }

  return { calls, puts, callStrikes, putStrikes };
}

export default function SignalsScreen() {
  const [selectedCoin, setSelectedCoin] = useState<CoinTab>("BTC");
  const [perspective, setPerspective] = useState<Perspective>("buyer");
  const [timeframe, setTimeframe] = useState<Timeframe>("1h");
  const { colors } = useTheme();

  const { data: coins, isLoading: coinsLoading, refetch: refetchCoins, isRefetching: coinsRefetching } = useMarketData();
  const { data: btcSummary, isLoading: btcLoading, refetch: refetchBTC } = useBookSummary("BTC");
  const { data: ethSummary, isLoading: ethLoading, refetch: refetchETH } = useBookSummary("ETH");
  const { data: btcOHLCV } = useOHLCV("bitcoin", 7);
  const { data: ethOHLCV } = useOHLCV("ethereum", 7);

  const isLoading = coinsLoading || btcLoading || ethLoading;

  const summary = selectedCoin === "BTC" ? btcSummary : ethSummary;
  const ohlcv = selectedCoin === "BTC" ? btcOHLCV : ethOHLCV;
  const coin = useMemo(
    () => coins?.find((c) => c.id === (selectedCoin === "BTC" ? "bitcoin" : "ethereum")),
    [coins, selectedCoin],
  );

  // ─── Shared: filter calls/puts ONCE ────────────────────────────
  const filtered = useMemo<FilteredOptions | null>(() => {
    if (!summary?.length) return null;
    return filterOptions(summary);
  }, [summary]);

  // ─── Shared: PCR (computed from filtered) ──────────────────────
  const pcrData = useMemo(() => {
    if (!filtered) return null;
    const totalCallOI = filtered.callStrikes.reduce((s, c) => s + c.oi, 0);
    const totalPutOI = filtered.putStrikes.reduce((s, c) => s + c.oi, 0);
    return calculatePCR(totalCallOI, totalPutOI);
  }, [filtered]);

  // ─── Shared: OI (computed from filtered) ───────────────────────
  const oiData = useMemo(() => {
    if (!filtered) return null;
    return analyzeOpenInterest(filtered.callStrikes, filtered.putStrikes);
  }, [filtered]);

  // ─── S/R from OHLCV ───────────────────────────────────────────
  const srData = useMemo(() => {
    if (!ohlcv?.length || !coin) return null;
    return calculateSupportResistance(ohlcv, coin.current_price);
  }, [ohlcv, coin]);

  // ─── Max Pain (depends on OI) ──────────────────────────────────
  const maxPainData = useMemo(() => {
    if (!oiData || !coin) return null;
    return analyzeMaxPain(oiData.maxPain, coin.current_price);
  }, [oiData, coin]);

  // ─── Support & Resistance Signal ──────────────────────────────
  const srSignalData = useMemo<SRSignalData | null>(() => {
    if (!srData || !coin) return null;
    return calculateSRSignal(srData, coin.current_price);
  }, [srData, coin]);

  // ─── Implied Volatility ────────────────────────────────────────
  const ivData = useMemo(() => {
    if (!ohlcv?.length || !coin) return null;
    return calculateImpliedVolatility(ohlcv, coin.current_price);
  }, [ohlcv, coin]);

  // ─── Trading Signal (depends on all above) ─────────────────────
  const signal = useMemo(() => {
    if (!pcrData || !srData || !oiData || !coin) return null;
    const currentPrice = coin.current_price;

    if (perspective === "buyer") {
      return generateBuyerSignal(pcrData, srData, oiData, currentPrice, ivData ?? undefined, timeframe);
    }
    return generateSellerSignal(pcrData, srData, oiData, currentPrice, ivData ?? undefined, timeframe);
  }, [pcrData, srData, oiData, ivData, coin, perspective, timeframe]);

  // Debounced refresh — prevents rapid-fire API calls from pull gesture spam
  const handleRefresh = useDebouncedCallback(() => {
    refetchCoins();
    if (selectedCoin === "BTC") refetchBTC();
    else refetchETH();
  }, 3000);

  // Stable callbacks for coin/perspective/timeframe changes
  const onSelectCoin = useCallback((c: CoinTab) => setSelectedCoin(c), []);
  const onSelectPerspective = useCallback((p: Perspective) => setPerspective(p), []);
  const onSelectTimeframe = useCallback((tf: Timeframe) => setTimeframe(tf), []);

  const tfInfo = TIMEFRAMES[timeframe];

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={coinsRefetching}
          onRefresh={handleRefresh}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      {/* Coin Selector */}
      <View style={styles.coinSelector}>
        {(["BTC", "ETH"] as CoinTab[]).map((c) => (
          <TouchableOpacity
            key={c}
            style={[
              styles.coinTab,
              { backgroundColor: colors.bgSurface, borderColor: colors.borderLight },
              selectedCoin === c && { backgroundColor: colors.primary + "10", borderColor: colors.primary + "30" },
            ]}
            onPress={() => onSelectCoin(c)}
            activeOpacity={0.7}
          >
            <Text style={[
              styles.coinTabText,
              { color: colors.textSecondary },
              selectedCoin === c && { color: colors.primary },
            ]}>
              {c === "BTC" ? "Bitcoin" : "Ethereum"} Options
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Perspective Toggle */}
      <View style={[styles.perspectiveToggle, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
        <TouchableOpacity
          style={[styles.perspectiveButton, perspective === "buyer" && { backgroundColor: colors.bgHighlight }]}
          onPress={() => onSelectPerspective("buyer")}
          activeOpacity={0.7}
        >
          <Text style={[
            styles.perspectiveText,
            { color: colors.textMuted },
            perspective === "buyer" && { color: colors.textPrimary },
          ]}>
            Option Buyer
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.perspectiveButton, perspective === "seller" && { backgroundColor: colors.bgHighlight }]}
          onPress={() => onSelectPerspective("seller")}
          activeOpacity={0.7}
        >
          <Text style={[
            styles.perspectiveText,
            { color: colors.textMuted },
            perspective === "seller" && { color: colors.textPrimary },
          ]}>
            Option Seller
          </Text>
        </TouchableOpacity>
      </View>

      {/* Timeframe Selector */}
      <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
        Timeframe — {tfInfo.label} ({tfInfo.group})
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.timeframeScroller}
        style={styles.timeframeScroll}
      >
        {TIMEFRAME_LIST.map((tf) => {
          const info = TIMEFRAMES[tf];
          const isActive = timeframe === tf;
          return (
            <TouchableOpacity
              key={tf}
              style={[
                styles.timeframeChip,
                {
                  backgroundColor: isActive ? colors.primary : colors.bgSurface,
                  borderColor: isActive ? colors.primary : colors.borderLight,
                },
              ]}
              onPress={() => onSelectTimeframe(tf)}
              activeOpacity={0.7}
            >
              <Text style={[
                styles.timeframeChipText,
                { color: isActive ? colors.textInverse : colors.textSecondary },
              ]}>
                {info.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {isLoading && !signal ? (
        <View style={styles.skeletonContainer}>
          <PriceBannerSkeleton />
          <SignalCardSkeleton />
          <Text style={[styles.sectionTitle, { color: colors.textSecondary, marginTop: 8 }]}>Technical Indicators</Text>
          <IndicatorCardSkeleton />
          <IndicatorCardSkeleton />
          <IndicatorCardSkeleton />
        </View>
      ) : (
        <>
          {/* Current Price Banner */}
          {coin && (
            <View style={[styles.priceBanner, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
              <Text style={[styles.priceBannerLabel, { color: colors.textMuted }]}>{coin.name} — Current Price</Text>
              <Text style={[styles.priceBannerValue, { color: colors.textPrimary }]}>
                ${coin.current_price?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
              <View style={styles.priceBannerRow}>
                <Text style={[
                  styles.priceBannerChange,
                  { color: (coin.price_change_percentage_24h ?? 0) >= 0 ? colors.green : colors.red },
                ]}>
                  {(coin.price_change_percentage_24h ?? 0) >= 0 ? "+" : ""}
                  {coin.price_change_percentage_24h?.toFixed(2)}%
                </Text>
                <Text style={[styles.priceChangeLabel, { color: colors.textMuted }]}>24h change</Text>
              </View>
            </View>
          )}

          {/* Trading Signal */}
          {signal && coin && (
            <View style={styles.signalSection}>
              <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                Trading Signal — {tfInfo.label}
              </Text>
              <SignalCard signal={signal} coinName={coin.name} />
            </View>
          )}

          {/* Indicators */}
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Technical Indicators</Text>

          {/* Support & Resistance Signal */}
          {srSignalData && (
            <View style={[styles.indicatorCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
              <Text style={[styles.indicatorTitle, { color: colors.textPrimary }]}>Support &amp; Resistance Signal</Text>

              {/* Bias gauge */}
              <View style={styles.srBiasRow}>
                <Text style={[styles.srBiasLabel, { color: colors.textMuted }]}>Bias</Text>
                <View style={styles.srBiasGaugeWrap}>
                  <View style={[styles.srBiasGauge, { backgroundColor: colors.bgHighlight }]}>
                    <View style={[
                      styles.srBiasFill,
                      {
                        left: `${50 + srSignalData.biasPercent / 2}%`,
                        backgroundColor: srSignalData.signal === "bullish" ? colors.green
                          : srSignalData.signal === "bearish" ? colors.red
                          : colors.primary,
                      },
                    ]} />
                  </View>
                  <View style={styles.srBiasEnds}>
                    <Text style={[styles.srBiasEndText, { color: colors.red }]}>Bearish</Text>
                    <Text style={[styles.srBiasEndText, { color: colors.green }]}>Bullish</Text>
                  </View>
                </View>
                <View style={[styles.sentimentBadge, {
                  backgroundColor: srSignalData.signal === "bullish" ? colors.greenLight
                    : srSignalData.signal === "bearish" ? colors.redLight
                    : colors.bgHighlight,
                }]}>
                  <Text style={[styles.sentimentText, {
                    color: srSignalData.signal === "bullish" ? colors.green
                      : srSignalData.signal === "bearish" ? colors.red
                      : colors.textSecondary,
                  }]}>
                    {srSignalData.signal === "bullish" ? "BUY" : srSignalData.signal === "bearish" ? "SELL" : "NEUTRAL"}
                  </Text>
                </View>
              </View>

              {/* Price position ladder */}
              <View style={styles.srLadder}>
                {srSignalData.nearestResistance && (
                  <View style={styles.srLadderLevel}>
                    <View style={[styles.srLadderDot, { backgroundColor: colors.red }]} />
                    <View style={styles.srLadderInfo}>
                      <Text style={[styles.srLadderType, { color: colors.red }]}>Resistance</Text>
                      <Text style={[styles.srLadderPrice, { color: colors.textPrimary }]}>
                        ${srSignalData.nearestResistance.price.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </Text>
                    </View>
                    <View style={styles.srLadderMeta}>
                      <Text style={[styles.srLadderDist, { color: colors.red }]}>
                        +{srSignalData.nearestResistance.distancePercent.toFixed(2)}%
                      </Text>
                      <View style={[styles.srDot, {
                        backgroundColor: srSignalData.nearestResistance.strength === "strong" ? colors.red : srSignalData.nearestResistance.strength === "moderate" ? colors.gold : "#9CA3AF",
                      }]} />
                      <Text style={[styles.srLadderStrength, { color: colors.textMuted }]}>
                        {srSignalData.nearestResistance.strength}
                      </Text>
                    </View>
                  </View>
                )}

                {/* Current price marker */}
                <View style={[styles.srCurrentPrice, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "40" }]}>
                  <View style={[styles.srCurrentDot, { backgroundColor: colors.primary }]} />
                  <Text style={[styles.srCurrentText, { color: colors.primary }]}>
                    Current — ${coin?.current_price?.toLocaleString(undefined, { maximumFractionDigits: 0 }) ?? "—"}
                  </Text>
                </View>

                {srSignalData.nearestSupport && (
                  <View style={styles.srLadderLevel}>
                    <View style={[styles.srLadderDot, { backgroundColor: colors.green }]} />
                    <View style={styles.srLadderInfo}>
                      <Text style={[styles.srLadderType, { color: colors.green }]}>Support</Text>
                      <Text style={[styles.srLadderPrice, { color: colors.textPrimary }]}>
                        ${srSignalData.nearestSupport.price.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </Text>
                    </View>
                    <View style={styles.srLadderMeta}>
                      <Text style={[styles.srLadderDist, { color: colors.green }]}>
                        {srSignalData.nearestSupport.distancePercent >= 0 ? "-" : ""}{Math.abs(srSignalData.nearestSupport.distancePercent).toFixed(2)}%
                      </Text>
                      <View style={[styles.srDot, {
                        backgroundColor: srSignalData.nearestSupport.strength === "strong" ? colors.green : srSignalData.nearestSupport.strength === "moderate" ? colors.gold : "#9CA3AF",
                      }]} />
                      <Text style={[styles.srLadderStrength, { color: colors.textMuted }]}>
                        {srSignalData.nearestSupport.strength}
                      </Text>
                    </View>
                  </View>
                )}
              </View>

              <Text style={[styles.indicatorHint, { color: colors.textMuted }]}>{srSignalData.implication}</Text>
            </View>
          )}

          {/* Implied Volatility (IV) */}
          {ivData && (
            <View style={[styles.indicatorCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
              <Text style={[styles.indicatorTitle, { color: colors.textPrimary }]}>Implied Volatility (IV)</Text>
              <View style={styles.ivRow}>
                <View style={styles.ivMain}>
                  <Text style={[styles.ivValue, { color: colors.textPrimary }]}>
                    {ivData.currentIV.toFixed(1)}%
                  </Text>
                  <View style={[styles.sentimentBadge, {
                    backgroundColor: ivData.ivRank === "low" ? colors.greenLight
                      : ivData.ivRank === "extreme" ? colors.redLight
                      : ivData.ivRank === "high" ? colors.goldLight
                      : colors.bgHighlight,
                  }]}>
                    <Text style={[styles.sentimentText, {
                      color: ivData.ivRank === "low" ? colors.green
                        : ivData.ivRank === "extreme" ? colors.red
                        : ivData.ivRank === "high" ? colors.gold
                        : colors.textSecondary,
                    }]}>
                      {ivData.ivRank.toUpperCase()}
                    </Text>
                  </View>
                </View>
                <View style={styles.ivDetails}>
                  <IndicatorDetailMemo
                    label="Percentile"
                    value={`${ivData.ivPercentile.toFixed(0)}th`}
                    colors={colors}
                  />
                  <IndicatorDetailMemo
                    label="Avg IV"
                    value={`${ivData.avgIV.toFixed(1)}%`}
                    colors={colors}
                  />
                </View>
              </View>
              <View style={[styles.ivBar, { backgroundColor: colors.bgHighlight }]}>
                <View style={[
                  styles.ivBarFill,
                  {
                    width: `${Math.min(100, ivData.ivPercentile)}%`,
                    backgroundColor: ivData.ivRank === "low" ? colors.green
                      : ivData.ivRank === "extreme" ? colors.red
                      : ivData.ivRank === "high" ? colors.gold
                      : colors.primary,
                  },
                ]} />
              </View>
              <Text style={[styles.indicatorHint, { color: colors.textMuted }]}>{ivData.implication}</Text>
            </View>
          )}

          {/* Max Pain */}
          {maxPainData && (
            <View style={[styles.indicatorCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
              <Text style={[styles.indicatorTitle, { color: colors.textPrimary }]}>Max Pain</Text>
              <View style={styles.maxPainRow}>
                <View style={styles.maxPainMain}>
                  <Text style={[styles.maxPainValue, { color: colors.textPrimary }]}>
                    ${maxPainData.maxPain.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </Text>
                  <View style={[styles.sentimentBadge, {
                    backgroundColor: maxPainData.signal === "bullish" ? colors.greenLight
                      : maxPainData.signal === "bearish" ? colors.redLight
                      : colors.bgHighlight,
                  }]}>
                    <Text style={[styles.sentimentText, {
                      color: maxPainData.signal === "bullish" ? colors.green
                        : maxPainData.signal === "bearish" ? colors.red
                        : colors.textSecondary,
                    }]}>
                      {maxPainData.direction.toUpperCase()}
                    </Text>
                  </View>
                </View>
                <View style={styles.maxPainDetails}>
                  <IndicatorDetailMemo
                    label="Distance"
                    value={`${maxPainData.distancePercent >= 0 ? "+" : ""}${maxPainData.distancePercent.toFixed(2)}%`}
                    colors={colors}
                  />
                  <IndicatorDetailMemo
                    label="Current"
                    value={`$${maxPainData.currentPrice.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
                    colors={colors}
                  />
                </View>
              </View>
              <Text style={[styles.indicatorHint, { color: colors.textMuted }]}>{maxPainData.implication}</Text>
            </View>
          )}

          {/* PCR Indicator */}
          {pcrData && (
            <View style={[styles.indicatorCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
              <Text style={[styles.indicatorTitle, { color: colors.textPrimary }]}>Put-Call Ratio (PCR)</Text>
              <View style={styles.indicatorRow}>
                <View style={styles.indicatorValueCol}>
                  <Text style={[styles.indicatorNumber, { color: colors.textPrimary }]}>{pcrData.ratio.toFixed(3)}</Text>
                  <View style={[styles.sentimentBadge, {
                    backgroundColor: pcrData.sentiment === "bullish" ? colors.greenLight
                      : pcrData.sentiment === "bearish" ? colors.redLight
                      : colors.goldLight,
                  }]}>
                    <Text style={[styles.sentimentText, {
                      color: pcrData.sentiment === "bullish" ? colors.green
                        : pcrData.sentiment === "bearish" ? colors.red
                        : colors.gold,
                    }]}>
                      {pcrData.sentiment.toUpperCase()}
                    </Text>
                  </View>
                </View>
                <View style={styles.indicatorDetails}>
                  <IndicatorDetailMemo label="Call OI" value={pcrData.totalCallOI.toLocaleString()} colors={colors} />
                  <IndicatorDetailMemo label="Put OI" value={pcrData.totalPutOI.toLocaleString()} colors={colors} />
                </View>
              </View>
              <Text style={[styles.indicatorHint, { color: colors.textMuted }]}>PCR &lt; 0.5 = Bullish | PCR &gt; 0.7 = Bearish</Text>
            </View>
          )}

          {/* Open Interest */}
          {oiData && (
            <View style={[styles.indicatorCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
              <Text style={[styles.indicatorTitle, { color: colors.textPrimary }]}>Open Interest Analysis</Text>
              <View style={styles.oiGrid}>
                <OIMetricMemo label="Total OI" value={`$${(oiData.totalOI / 1e6).toFixed(1)}M`} colors={colors} />
                <OIMetricMemo label="Call OI" value={`$${(oiData.callOI / 1e6).toFixed(1)}M`} colors={colors} />
                <OIMetricMemo label="Put OI" value={`$${(oiData.putOI / 1e6).toFixed(1)}M`} colors={colors} />
                <OIMetricMemo label="Max Pain" value={`$${oiData.maxPain.toLocaleString()}`} colors={colors} />
              </View>
              <View style={[styles.wallRow, { backgroundColor: colors.bgHighlight }]}>
                <View style={styles.wallItem}>
                  <Text style={[styles.wallLabel, { color: colors.textMuted }]}>Call Wall</Text>
                  <Text style={[styles.wallValue, { color: colors.textPrimary }]}>${oiData.callWall.strike.toLocaleString()}</Text>
                  <Text style={[styles.wallOI, { color: colors.textSecondary }]}>{oiData.callWall.oi.toLocaleString()} OI</Text>
                </View>
                <View style={[styles.wallDivider, { backgroundColor: colors.borderLight }]} />
                <View style={styles.wallItem}>
                  <Text style={[styles.wallLabel, { color: colors.textMuted }]}>Put Wall</Text>
                  <Text style={[styles.wallValue, { color: colors.textPrimary }]}>${oiData.putWall.strike.toLocaleString()}</Text>
                  <Text style={[styles.wallOI, { color: colors.textSecondary }]}>{oiData.putWall.oi.toLocaleString()} OI</Text>
                </View>
              </View>
            </View>
          )}

          {/* Support & Resistance */}
          {srData && srData.length > 0 && (
            <View style={[styles.indicatorCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
              <Text style={[styles.indicatorTitle, { color: colors.textPrimary }]}>Support &amp; Resistance</Text>
              {srData.slice(0, 6).map((level, i) => (
                <View key={i} style={[styles.srRow, { borderBottomColor: colors.borderLight }]}>
                  <View style={[styles.srType, {
                    backgroundColor: level.type === "resistance" ? colors.redLight : colors.greenLight,
                  }]}>
                    <Text style={[styles.srTypeText, {
                      color: level.type === "resistance" ? colors.red : colors.green,
                    }]}>
                      {level.type === "resistance" ? "R" : "S"}
                    </Text>
                  </View>
                  <Text style={[styles.srPrice, { color: colors.textPrimary }]}>
                    ${level.price.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </Text>
                  <View style={styles.srStrength}>
                    <View style={[
                      styles.srStrengthDot,
                      level.strength === "strong" && styles.srStrong,
                      level.strength === "moderate" && styles.srModerate,
                      level.strength === "weak" && styles.srWeak,
                    ]} />
                    <Text style={[styles.srStrengthText, { color: colors.textSecondary }]}>{level.strength}</Text>
                  </View>
                  <Text style={[styles.srTouches, { color: colors.textMuted }]}>{level.touches} touches</Text>
                </View>
              ))}
            </View>
          )}
        </>
      )}

      <View style={styles.bottomSpacer} />
    </ScrollView>
  );
}

// ─── Memoized sub-components ─────────────────────────────────────

const IndicatorDetail = memo(function IndicatorDetail({
  label,
  value,
  colors: _colors,
}: {
  label: string;
  value: string;
  colors: ColorPalette;
}) {
  return (
    <View style={styles.detailItem}>
      <Text style={[styles.detailLabel, { color: _colors.textMuted }]}>{label}</Text>
      <Text style={[styles.detailValue, { color: _colors.textPrimary }]}>{value}</Text>
    </View>
  );
});
const IndicatorDetailMemo = IndicatorDetail;

const OIMetric = memo(function OIMetric({
  label,
  value,
  colors: _colors,
}: {
  label: string;
  value: string;
  colors: ColorPalette;
}) {
  return (
    <View style={[styles.oiMetric, { backgroundColor: _colors.bgHighlight }]}>
      <Text style={[styles.oiMetricLabel, { color: _colors.textMuted }]}>{label}</Text>
      <Text style={[styles.oiMetricValue, { color: _colors.textPrimary }]}>{value}</Text>
    </View>
  );
});
const OIMetricMemo = OIMetric;

// ─── Styles ──────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingTop: 8,
  },
  coinSelector: {
    flexDirection: "row",
    marginBottom: 12,
    gap: 8,
  },
  coinTab: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.03,
        shadowRadius: 3,
      },
      android: { elevation: 1 },
    }),
  },
  coinTabText: {
    fontSize: 14,
    fontWeight: "600",
  },
  perspectiveToggle: {
    flexDirection: "row",
    marginBottom: 12,
    borderRadius: 14,
    padding: 3,
    borderWidth: 1,
  },
  perspectiveButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
  },
  perspectiveText: {
    fontSize: 13,
    fontWeight: "600",
  },
  timeframeScroll: {
    marginBottom: 16,
  },
  timeframeScroller: {
    gap: 8,
    paddingRight: 16,
  },
  timeframeChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  timeframeChipText: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  skeletonContainer: {
    paddingTop: 4,
  },
  priceBanner: {
    alignItems: "center",
    marginBottom: 20,
    paddingVertical: 24,
    borderRadius: 16,
    borderWidth: 1,
  },
  priceBannerLabel: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  priceBannerValue: {
    fontSize: 36,
    fontWeight: "800",
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  priceBannerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  priceBannerChange: {
    fontSize: 15,
    fontWeight: "700",
  },
  priceChangeLabel: {
    fontSize: 13,
    fontWeight: "500",
  },
  signalSection: {
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
    marginTop: 4,
  },
  indicatorCard: {
    marginBottom: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
      },
      android: { elevation: 2 },
    }),
  },
  indicatorTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 12,
  },
  indicatorRow: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 12,
  },
  indicatorValueCol: {
    flex: 1,
  },
  indicatorNumber: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  sentimentBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sentimentText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  indicatorDetails: {
    flex: 1,
    justifyContent: "center",
    gap: 8,
  },
  detailItem: {},
  detailLabel: {
    fontSize: 11,
    fontWeight: "500",
    textTransform: "uppercase",
    marginBottom: 2,
  },
  detailValue: {
    fontSize: 16,
    fontWeight: "700",
  },
  indicatorHint: {
    fontSize: 11,
    fontStyle: "italic",
    lineHeight: 16,
  },
  // S/R Signal
  srBiasRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
  },
  srBiasLabel: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  srBiasGaugeWrap: {
    flex: 1,
  },
  srBiasGauge: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
    position: "relative",
    marginBottom: 4,
  },
  srBiasFill: {
    position: "absolute",
    top: 0,
    width: 4,
    height: "100%",
    borderRadius: 2,
    marginLeft: -2,
  },
  srBiasEnds: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  srBiasEndText: {
    fontSize: 9,
    fontWeight: "600",
  },
  srLadder: {
    marginBottom: 14,
    gap: 2,
  },
  srLadderLevel: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "transparent",
    gap: 10,
  },
  srLadderDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  srLadderInfo: {
    flex: 1,
  },
  srLadderType: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  srLadderPrice: {
    fontSize: 18,
    fontWeight: "800",
    marginTop: 1,
  },
  srLadderMeta: {
    alignItems: "flex-end",
    gap: 2,
  },
  srLadderDist: {
    fontSize: 14,
    fontWeight: "700",
  },
  srDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  srLadderStrength: {
    fontSize: 10,
    fontWeight: "500",
    textTransform: "capitalize",
  },
  srCurrentPrice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginVertical: 4,
  },
  srCurrentDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  srCurrentText: {
    fontSize: 13,
    fontWeight: "700",
  },
  // IV
  ivRow: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 12,
  },
  ivMain: {
    flex: 1,
  },
  ivValue: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  ivDetails: {
    flex: 1,
    justifyContent: "center",
    gap: 8,
  },
  ivBar: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
    marginBottom: 10,
  },
  ivBarFill: {
    height: "100%",
    borderRadius: 3,
  },
  // Max Pain
  maxPainRow: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 12,
  },
  maxPainMain: {
    flex: 1,
  },
  maxPainValue: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  maxPainDetails: {
    flex: 1,
    justifyContent: "center",
    gap: 8,
  },
  // OI Grid
  oiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 16,
  },
  oiMetric: {
    flex: 1,
    minWidth: "45%",
    borderRadius: 10,
    padding: 12,
    alignItems: "center",
  },
  oiMetricLabel: {
    fontSize: 10,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.3,
    marginBottom: 4,
  },
  oiMetricValue: {
    fontSize: 18,
    fontWeight: "800",
  },
  wallRow: {
    flexDirection: "row",
    borderRadius: 10,
    padding: 14,
    alignItems: "center",
  },
  wallItem: {
    flex: 1,
    alignItems: "center",
  },
  wallLabel: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    marginBottom: 4,
  },
  wallValue: {
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 2,
  },
  wallOI: {
    fontSize: 12,
    fontWeight: "500",
  },
  wallDivider: {
    width: 1,
    height: 40,
    marginHorizontal: 8,
  },
  srRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  srType: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  srTypeText: {
    fontSize: 12,
    fontWeight: "800",
  },
  srPrice: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
  },
  srStrength: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  srStrengthDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#9CA3AF",
  },
  srStrong: {
    backgroundColor: "#10B981",
  },
  srModerate: {
    backgroundColor: "#F59E0B",
  },
  srWeak: {
    backgroundColor: "#9CA3AF",
  },
  srStrengthText: {
    fontSize: 11,
    fontWeight: "500",
    textTransform: "capitalize",
  },
  srTouches: {
    fontSize: 11,
    fontWeight: "500",
  },
  bottomSpacer: {
    height: 24,
  },
});
