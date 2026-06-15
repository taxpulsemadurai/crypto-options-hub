import { memo } from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import { TrendingUp, TrendingDown } from "lucide-react-native";
import SparklineChart from "./SparklineChart";
import { useTheme } from "@/hooks/useTheme";
import { type ColorPalette } from "@/constants/colors";
import type { CoinMarketData } from "@/services/api";

interface MarketCardProps {
  coin: CoinMarketData;
}

const MarketCard = memo(function MarketCard({ coin }: MarketCardProps) {
  const { colors } = useTheme();
  const isPositive = coin.price_change_percentage_24h >= 0;
  const accentColor = isPositive ? colors.green : colors.red;

  return (
    <View style={[
      styles.card,
      {
        backgroundColor: colors.bgSurface,
        borderColor: colors.borderProminent,
        shadowColor: colors.cardShadow,
      },
    ]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.coinInfo}>
          <View style={[styles.iconPlaceholder, { backgroundColor: accentColor + "18" }]}>
            <Text style={[styles.iconText, { color: accentColor }]}>
              {coin.symbol.toUpperCase().charAt(0)}
            </Text>
          </View>
          <View>
            <Text style={[styles.name, { color: colors.textPrimary }]}>{coin.name}</Text>
            <Text style={[styles.symbol, { color: colors.textMuted }]}>{coin.symbol.toUpperCase()}/USD</Text>
          </View>
        </View>
        <View style={[styles.changeBadge, { backgroundColor: accentColor + "15" }]}>
          {isPositive ? (
            <TrendingUp size={14} color={colors.green} />
          ) : (
            <TrendingDown size={14} color={colors.red} />
          )}
          <Text style={[styles.changeText, { color: accentColor }]}>
            {isPositive ? "+" : ""}{coin.price_change_percentage_24h?.toFixed(2)}%
          </Text>
        </View>
      </View>

      {/* Price */}
      <View style={styles.priceRow}>
        <Text style={[styles.price, { color: colors.textPrimary }]}>
          ${coin.current_price?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </Text>
        <Text style={[styles.priceChange, { color: accentColor }]}>
          {isPositive ? "+" : ""}{coin.price_change_24h?.toFixed(2)}
        </Text>
      </View>

      {/* Sparkline */}
      {coin.sparkline_in_7d?.price && coin.sparkline_in_7d.price.length > 0 && (
        <View style={styles.sparklineContainer}>
          <SparklineChart
            data={coin.sparkline_in_7d.price}
            color={accentColor}
            height={56}
          />
        </View>
      )}

      {/* Metrics Row */}
      <View style={[styles.metricsRow, { borderTopColor: colors.borderLight }]}>
        <MetricMemo label="24h High" value={`$${coin.high_24h?.toLocaleString()}`} colors={colors} />
        <MetricMemo label="24h Low" value={`$${coin.low_24h?.toLocaleString()}`} colors={colors} />
        <MetricMemo label="Volume" value={`$${(coin.total_volume / 1e9).toFixed(1)}B`} colors={colors} />
      </View>

      {/* Data Source */}
      <Text style={[styles.source, { color: colors.textMuted }]}>Source: Binance</Text>
    </View>
  );
});

const Metric = memo(function Metric({ label, value, colors }: { label: string; value: string; colors: ColorPalette }) {
  return (
    <View style={styles.metric}>
      <Text style={[styles.metricLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.metricValue, { color: colors.textSecondary }]}>{value}</Text>
    </View>
  );
});
const MetricMemo = Metric;

export default MarketCard;

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 2,
    padding: 16,
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
      },
      android: { elevation: 6 },
    }),
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  coinInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  iconPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  iconText: {
    fontSize: 18,
    fontWeight: "700",
  },
  name: {
    fontSize: 17,
    fontWeight: "700",
  },
  symbol: {
    fontSize: 12,
    fontWeight: "500",
  },
  changeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  changeText: {
    fontSize: 14,
    fontWeight: "700",
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    marginBottom: 12,
  },
  price: {
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  priceChange: {
    fontSize: 15,
    fontWeight: "600",
  },
  sparklineContainer: {
    marginBottom: 16,
    borderRadius: 8,
    overflow: "hidden",
  },
  metricsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    paddingTop: 12,
  },
  metric: {
    alignItems: "center",
    flex: 1,
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: "500",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 14,
    fontWeight: "600",
  },
  source: {
    fontSize: 10,
    textAlign: "right",
    marginTop: 8,
    fontWeight: "500",
  },
});
