import { useCallback, useMemo, memo } from "react";
import { View, Text, ScrollView, StyleSheet, RefreshControl, TouchableOpacity, Platform } from "react-native";
import { useRouter } from "expo-router";
import { TrendingUp, TrendingDown, ChevronRight } from "lucide-react-native";
import { useMarketData } from "@/hooks/useMarketData";
import { useDebouncedCallback } from "@/hooks/useDebounce";
import MarketCard from "@/components/MarketCard";
import { MarketCardSkeleton, OverviewCardsSkeleton } from "@/components/SkeletonLoader";
import { useTheme } from "@/hooks/useTheme";
import type { CoinMarketData } from "@/services/api";

export default function DashboardScreen() {
  const { data: coins, isLoading, isError, refetch, isRefetching } = useMarketData();
  const { colors } = useTheme();
  const router = useRouter();

  // Debounced refetch to prevent rapid-fire API calls (e.g. pull-to-refresh spam)
  const debouncedRefetch = useDebouncedCallback(refetch, 3000);

  // Stabilize router.push callback — prevents re-creating inline functions
  const goToChart = useCallback(
    (coinId: string) => { router.push({ pathname: "/chart", params: { coinId } }); },
    [router],
  );

  const btc = useMemo(() => coins?.find((c) => c.id === "bitcoin"), [coins]);
  const eth = useMemo(() => coins?.find((c) => c.id === "ethereum"), [coins]);
  const totalVolume = useMemo(() => coins?.reduce((sum, c) => sum + c.total_volume, 0) ?? 0, [coins]);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={debouncedRefetch}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      {isLoading && !coins ? (
        <View style={styles.skeletonContainer}>
          <OverviewCardsSkeleton />
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Markets</Text>
          <MarketCardSkeleton />
          <MarketCardSkeleton />
        </View>
      ) : isError ? (
        <ErrorCard onRetry={debouncedRefetch} colors={colors} />
      ) : (
        <>
          {/* Market Overview — clickable asset cards */}
          <MarketOverviewMemo
            btc={btc ?? null}
            eth={eth ?? null}
            totalVolume={totalVolume}
            colors={colors}
            onGoToChart={goToChart}
          />

          {/* Individual Coin Cards — clickable to chart */}
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Markets</Text>
          {coins?.map((coin) => (
            <TouchableOpacity
              key={coin.id}
              style={styles.cardWrapper}
              activeOpacity={0.9}
              onPress={() => goToChart(coin.id)}
            >
              <MarketCard coin={coin} />
            </TouchableOpacity>
          ))}
        </>
      )}

      <View style={styles.bottomSpacer} />
    </ScrollView>
  );
}

// ─── Memoized sub-components ─────────────────────────────────────

interface MarketOverviewProps {
  btc: CoinMarketData | null;
  eth: CoinMarketData | null;
  totalVolume: number;
  colors: ReturnType<typeof useTheme>["colors"];
  onGoToChart: (coinId: string) => void;
}

const MarketOverview = memo(function MarketOverview({
  btc,
  eth,
  totalVolume,
  colors,
  onGoToChart,
}: MarketOverviewProps) {
  return (
    <View style={styles.overviewSection}>
      <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Market Overview</Text>
      <View style={styles.overviewGrid}>
        <TouchableOpacity
          style={[
            styles.overviewCard,
            {
              backgroundColor: colors.bgSurface,
              borderColor: colors.borderProminent,
              shadowColor: colors.cardShadowElevated,
            },
            Platform.OS === "ios"
              ? { shadowOpacity: 0.08, shadowOffset: { width: 0, height: 3 }, shadowRadius: 10 }
              : { elevation: 5 },
          ]}
          activeOpacity={0.85}
          onPress={() => onGoToChart("bitcoin")}
        >
          <Text style={[styles.overviewLabel, { color: colors.textMuted }]}>BTC Price</Text>
          <Text style={[
            styles.overviewValue,
            { color: (btc?.price_change_percentage_24h ?? 0) >= 0 ? colors.green : colors.red },
          ]}>
            ${btc?.current_price?.toLocaleString(undefined, { maximumFractionDigits: 0 }) ?? "--"}
          </Text>
          <View style={styles.overviewChangeRow}>
            {btc?.price_change_percentage_24h != null && (
              <>
                {(btc.price_change_percentage_24h ?? 0) >= 0
                  ? <TrendingUp size={12} color={colors.green} />
                  : <TrendingDown size={12} color={colors.red} />
                }
                <Text style={[
                  styles.overviewChange,
                  { color: (btc?.price_change_percentage_24h ?? 0) >= 0 ? colors.green : colors.red },
                ]}>
                  {btc.price_change_percentage_24h >= 0 ? "+" : ""}{btc.price_change_percentage_24h.toFixed(2)}%
                </Text>
              </>
            )}
          </View>
          <View style={styles.tapHint}>
            <ChevronRight size={12} color={colors.textMuted} />
            <Text style={[styles.tapHintText, { color: colors.textMuted }]}>Chart</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.overviewCard,
            {
              backgroundColor: colors.bgSurface,
              borderColor: colors.borderProminent,
              shadowColor: colors.cardShadowElevated,
            },
            Platform.OS === "ios"
              ? { shadowOpacity: 0.08, shadowOffset: { width: 0, height: 3 }, shadowRadius: 10 }
              : { elevation: 5 },
          ]}
          activeOpacity={0.85}
          onPress={() => onGoToChart("ethereum")}
        >
          <Text style={[styles.overviewLabel, { color: colors.textMuted }]}>ETH Price</Text>
          <Text style={[
            styles.overviewValue,
            { color: (eth?.price_change_percentage_24h ?? 0) >= 0 ? colors.green : colors.red },
          ]}>
            ${eth?.current_price?.toLocaleString(undefined, { maximumFractionDigits: 0 }) ?? "--"}
          </Text>
          <View style={styles.overviewChangeRow}>
            {eth?.price_change_percentage_24h != null && (
              <>
                {(eth.price_change_percentage_24h ?? 0) >= 0
                  ? <TrendingUp size={12} color={colors.green} />
                  : <TrendingDown size={12} color={colors.red} />
                }
                <Text style={[
                  styles.overviewChange,
                  { color: (eth?.price_change_percentage_24h ?? 0) >= 0 ? colors.green : colors.red },
                ]}>
                  {eth.price_change_percentage_24h >= 0 ? "+" : ""}{eth.price_change_percentage_24h.toFixed(2)}%
                </Text>
              </>
            )}
          </View>
          <View style={styles.tapHint}>
            <ChevronRight size={12} color={colors.textMuted} />
            <Text style={[styles.tapHintText, { color: colors.textMuted }]}>Chart</Text>
          </View>
        </TouchableOpacity>

        <View style={[
          styles.overviewCard,
          { backgroundColor: colors.bgSurface, borderColor: colors.borderLight },
          Platform.OS === "ios"
            ? { shadowOpacity: 0.04, shadowOffset: { width: 0, height: 1 }, shadowRadius: 4, shadowColor: "#000" }
            : { elevation: 2 },
        ]}>
          <Text style={[styles.overviewLabel, { color: colors.textMuted }]}>24h Volume</Text>
          <Text style={[styles.overviewValue, { color: colors.textPrimary }]}>
            ${(totalVolume / 1e9).toFixed(1)}B
          </Text>
        </View>

        <View style={[
          styles.overviewCard,
          { backgroundColor: colors.bgSurface, borderColor: colors.borderLight },
          Platform.OS === "ios"
            ? { shadowOpacity: 0.04, shadowOffset: { width: 0, height: 1 }, shadowRadius: 4, shadowColor: "#000" }
            : { elevation: 2 },
        ]}>
          <Text style={[styles.overviewLabel, { color: colors.textMuted }]}>24h Change</Text>
          <Text style={[
            styles.overviewValue,
            { color: (btc?.price_change_percentage_24h ?? 0) >= 0 ? colors.green : colors.red },
          ]}>
            {btc?.price_change_percentage_24h != null
              ? `${btc.price_change_percentage_24h >= 0 ? "+" : ""}${btc.price_change_percentage_24h.toFixed(2)}%`
              : "--"}
          </Text>
        </View>
      </View>
    </View>
  );
});

// Alias to avoid naming conflicts in dev tools
const MarketOverviewMemo = MarketOverview;

const ErrorCard = memo(function ErrorCard({
  onRetry,
  colors,
}: {
  onRetry: () => void;
  colors: ReturnType<typeof useTheme>["colors"];
}) {
  return (
    <View style={[styles.errorCard, { backgroundColor: colors.redLight, borderColor: colors.red + "20" }]}>
      <Text style={[styles.errorTitle, { color: colors.red }]}>Unable to Load Data</Text>
      <Text style={[styles.errorDescription, { color: colors.textSecondary }]}>Check your connection and try again</Text>
      <Text style={[styles.retryButton, { color: colors.primary }]} onPress={onRetry}>Retry</Text>
    </View>
  );
});

// ─── Styles ──────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingTop: 8,
  },
  skeletonContainer: {
    paddingTop: 4,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
    marginTop: 4,
  },
  overviewSection: {
    marginBottom: 12,
  },
  overviewGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  overviewCard: {
    flex: 1,
    minWidth: "45%",
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 14,
    borderWidth: 2,
  },
  overviewLabel: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  overviewValue: {
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -1,
    marginBottom: 6,
  },
  overviewChangeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 8,
  },
  overviewChange: {
    fontSize: 14,
    fontWeight: "700",
  },
  tapHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.06)",
  },
  tapHintText: {
    fontSize: 10,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  cardWrapper: {
    marginBottom: 12,
  },
  errorCard: {
    borderRadius: 14,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 4,
  },
  errorDescription: {
    fontSize: 14,
    marginBottom: 16,
  },
  retryButton: {
    fontSize: 15,
    fontWeight: "700",
  },
  bottomSpacer: {
    height: 24,
  },
});
