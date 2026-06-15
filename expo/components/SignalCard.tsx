import { memo } from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import { ArrowUp, ArrowDown, Minus } from "lucide-react-native";
import { useTheme } from "@/hooks/useTheme";
import type { TradingSignal } from "@/services/indicators";

interface SignalCardProps {
  signal: TradingSignal;
  coinName: string;
}

const SignalCard = memo(function SignalCard({ signal, coinName }: SignalCardProps) {
  const { colors } = useTheme();

  const signalColorMap: Record<string, string> = {
    strong_buy: colors.green,
    buy: colors.green,
    neutral: colors.gold,
    sell: colors.red,
    strong_sell: colors.red,
  };

  const accent = signalColorMap[signal.type] ?? colors.neutral;
  const isBuyer = signal.forBuyers;

  return (
    <View style={[styles.card, { backgroundColor: colors.bgSurface, borderColor: accent + "35" }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={[styles.badge, { backgroundColor: accent + "18" }]}>
          {signal.type === "strong_buy" || signal.type === "buy" ? (
            <ArrowUp size={14} color={accent} />
          ) : signal.type === "strong_sell" || signal.type === "sell" ? (
            <ArrowDown size={14} color={accent} />
          ) : (
            <Minus size={14} color={accent} />
          )}
          <Text style={[styles.badgeText, { color: accent }]}>{signal.label}</Text>
        </View>
        <View style={[styles.perspectiveBadge, { backgroundColor: colors.bgHighlight, borderColor: colors.borderLight }]}>
          <Text style={[styles.perspectiveText, { color: colors.textSecondary }]}>
            {isBuyer ? "Option Buyer" : "Option Seller"}
          </Text>
        </View>
      </View>

      {/* Description */}
      <Text style={[styles.description, { color: colors.textSecondary }]}>{signal.description}</Text>

      {/* Confidence Bar */}
      <View style={styles.confidenceSection}>
        <View style={styles.confidenceHeader}>
          <Text style={[styles.confidenceLabel, { color: colors.textMuted }]}>Signal Confidence</Text>
          <Text style={[styles.confidenceValue, { color: accent }]}>
            {signal.confidence}%
          </Text>
        </View>
        <View style={[styles.confidenceBar, { backgroundColor: colors.bgHighlight }]}>
          <View
            style={[
              styles.confidenceFill,
              { width: `${signal.confidence}%`, backgroundColor: accent },
            ]}
          />
        </View>
      </View>

      {/* Timeframe badge if present */}
      {signal.timeframe && (
        <View style={[styles.timeframeBadge, { backgroundColor: colors.bgHighlight }]}>
          <Text style={[styles.timeframeBadgeText, { color: colors.textMuted }]}>
            {signal.timeframe} signal
          </Text>
        </View>
      )}

      {/* Reasons */}
      <View style={[styles.reasons, { borderTopColor: colors.borderLight }]}>
        <Text style={[styles.reasonsTitle, { color: colors.textMuted }]}>Key Factors</Text>
        {signal.reasons.map((reason, i) => (
          <View key={i} style={styles.reasonRow}>
            <View style={[styles.reasonDot, { backgroundColor: accent + "60" }]} />
            <Text style={[styles.reasonText, { color: colors.textPrimary }]}>{reason}</Text>
          </View>
        ))}
      </View>
    </View>
  );
});

export default SignalCard;

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 2,
    padding: 16,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 10,
      },
      android: { elevation: 4 },
    }),
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  badgeText: {
    fontSize: 14,
    fontWeight: "700",
  },
  perspectiveBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  perspectiveText: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  confidenceSection: {
    marginBottom: 12,
  },
  confidenceHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  confidenceLabel: {
    fontSize: 13,
    fontWeight: "500",
  },
  confidenceValue: {
    fontSize: 16,
    fontWeight: "800",
  },
  confidenceBar: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
  },
  confidenceFill: {
    height: "100%",
    borderRadius: 3,
  },
  timeframeBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 12,
  },
  timeframeBadgeText: {
    fontSize: 10,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  reasons: {
    borderTopWidth: 1,
    paddingTop: 12,
  },
  reasonsTitle: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  reasonRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginBottom: 6,
  },
  reasonDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 6,
  },
  reasonText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
});
