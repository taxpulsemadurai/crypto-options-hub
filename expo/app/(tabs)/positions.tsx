import { useMemo, useCallback, memo } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  X,
  Clock,
  BarChart3,
  Inbox,
} from "lucide-react-native";
import {
  usePaperTrading,
  positionPnl,
  type PaperPosition,
  type PendingOrder,
} from "@/hooks/usePaperTrading";
import { useTheme } from "@/hooks/useTheme";
import type { ColorPalette } from "@/constants/colors";

// ─── Position Card ───────────────────────────────────────────────

const PositionRow = memo(function PositionRow({
  pos,
  colors,
  onClose,
}: {
  pos: PaperPosition;
  colors: ColorPalette;
  onClose: (id: string) => void;
}) {
  const mark = pos.currentMarkPrice ?? pos.entryPrice;
  const pnl = positionPnl(pos, mark);
  const pnlPct = pos.entryPrice > 0 ? (pnl / (pos.entryPrice * pos.quantity)) * 100 : 0;
  const sideColor = pos.side === "buy" ? colors.green : colors.red;
  const typeColor = pos.optionType === "call" ? colors.green : colors.red;

  return (
    <View style={[styles.card, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
      <View style={styles.cardTop}>
        <View style={styles.cardLeft}>
          <View style={[styles.sidePill, { backgroundColor: sideColor + "18" }]}>
            <Text style={[styles.sidePillText, { color: sideColor }]}>
              {pos.side === "buy" ? "LONG" : "SHORT"}
            </Text>
          </View>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            {pos.currency} ${pos.strike.toLocaleString()}{" "}
            <Text style={{ color: typeColor }}>{pos.optionType === "call" ? "CE" : "PE"}</Text>
          </Text>
        </View>
        <View style={[styles.pnlBadge, { backgroundColor: pnl >= 0 ? colors.greenLight : colors.redLight }]}>
          <Text style={[styles.pnlBadgeText, { color: pnl >= 0 ? colors.green : colors.red }]}>
            {pnl >= 0 ? "+" : ""}${pnl.toFixed(2)}
          </Text>
        </View>
      </View>

      <View style={styles.metricsGrid}>
        <Metric label="Entry" value={`$${pos.entryPrice.toFixed(2)}`} colors={colors} />
        <Metric label="Mark" value={`$${mark.toFixed(2)}`} colors={colors} />
        <Metric label="Qty" value={`${pos.quantity}`} colors={colors} />
        <Metric
          label="Return"
          value={`${pnlPct >= 0 ? "+" : ""}${pnlPct.toFixed(1)}%`}
          valueColor={pnlPct >= 0 ? colors.green : colors.red}
          colors={colors}
        />
      </View>

      <View style={styles.cardFooter}>
        <Text style={[styles.expiryText, { color: colors.textMuted }]}>{pos.expiryLabel}</Text>
        <TouchableOpacity
          style={[styles.closeBtn, { backgroundColor: colors.redLight, borderColor: colors.red + "30" }]}
          onPress={() => onClose(pos.id)}
          activeOpacity={0.7}
        >
          <X size={12} color={colors.red} />
          <Text style={[styles.closeBtnText, { color: colors.red }]}>Close</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});

const PendingRow = memo(function PendingRow({
  order,
  colors,
  onCancel,
}: {
  order: PendingOrder;
  colors: ColorPalette;
  onCancel: (id: string) => void;
}) {
  const sideColor = order.side === "buy" ? colors.green : colors.red;
  const typeColor = order.optionType === "call" ? colors.green : colors.red;
  return (
    <View style={[styles.card, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
      <View style={styles.cardTop}>
        <View style={styles.cardLeft}>
          <View style={[styles.kindPill, { backgroundColor: colors.gold + "1A" }]}>
            <Clock size={11} color={colors.gold} />
            <Text style={[styles.kindPillText, { color: colors.gold }]}>
              {order.orderKind === "limit" ? "LIMIT" : "STOP"}
            </Text>
          </View>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            {order.currency} ${order.strike.toLocaleString()}{" "}
            <Text style={{ color: typeColor }}>{order.optionType === "call" ? "CE" : "PE"}</Text>
          </Text>
        </View>
        <Text style={[styles.sideTag, { color: sideColor }]}>
          {order.side.toUpperCase()}
        </Text>
      </View>
      <View style={styles.cardFooter}>
        <Text style={[styles.expiryText, { color: colors.textMuted }]}>
          Trigger @ ${order.triggerPrice.toFixed(2)} · Qty {order.quantity}
        </Text>
        <TouchableOpacity
          style={[styles.closeBtn, { backgroundColor: colors.bgHighlight, borderColor: colors.borderLight }]}
          onPress={() => onCancel(order.id)}
          activeOpacity={0.7}
        >
          <X size={12} color={colors.textSecondary} />
          <Text style={[styles.closeBtnText, { color: colors.textSecondary }]}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});

function Metric({
  label,
  value,
  valueColor,
  colors,
}: {
  label: string;
  value: string;
  valueColor?: string;
  colors: ColorPalette;
}) {
  return (
    <View style={styles.metric}>
      <Text style={[styles.metricLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.metricValue, { color: valueColor ?? colors.textPrimary }]}>{value}</Text>
    </View>
  );
}

// ─── Screen ──────────────────────────────────────────────────────

export default function PositionsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const {
    balance,
    positions,
    pendingOrders,
    closePosition,
    cancelOrder,
    portfolioValue,
    totalPnl,
  } = usePaperTrading();

  const totalEquity = balance + portfolioValue;

  const handleClose = useCallback(
    (id: string) => {
      Alert.alert("Close Position", "Close this position at the current mark price?", [
        { text: "Cancel", style: "cancel" },
        { text: "Close", style: "destructive", onPress: () => closePosition(id) },
      ]);
    },
    [closePosition],
  );

  const handleCancel = useCallback(
    (id: string) => {
      Alert.alert("Cancel Order", "Remove this pending order?", [
        { text: "Keep", style: "cancel" },
        { text: "Cancel Order", style: "destructive", onPress: () => cancelOrder(id) },
      ]);
    },
    [cancelOrder],
  );

  const openAnalysis = useCallback(() => {
    router.push("/analysis");
  }, [router]);

  const hasActivity = positions.length > 0 || pendingOrders.length > 0;

  const dayChangeColor = useMemo(
    () => (totalPnl >= 0 ? colors.green : colors.red),
    [totalPnl, colors],
  );

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Equity summary */}
      <View style={[styles.summaryCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderProminent }]}>
        <View style={styles.summaryHeader}>
          <Wallet size={18} color={colors.primary} />
          <Text style={[styles.summaryTitle, { color: colors.primary }]}>Portfolio</Text>
        </View>
        <Text style={[styles.equityValue, { color: colors.textPrimary }]}>
          ${totalEquity.toLocaleString(undefined, { maximumFractionDigits: 2 })}
        </Text>
        <View style={[styles.pnlRow, { backgroundColor: totalPnl >= 0 ? colors.greenLight : colors.redLight }]}>
          {totalPnl >= 0 ? (
            <TrendingUp size={14} color={dayChangeColor} />
          ) : (
            <TrendingDown size={14} color={dayChangeColor} />
          )}
          <Text style={[styles.pnlText, { color: dayChangeColor }]}>
            {totalPnl >= 0 ? "+" : ""}${totalPnl.toFixed(2)} Unrealized P&L
          </Text>
        </View>
        <View style={styles.summaryGrid}>
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Cash</Text>
            <Text style={[styles.summaryItemValue, { color: colors.textPrimary }]}>
              ${balance.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </Text>
          </View>
          <View style={[styles.summaryDivider, { backgroundColor: colors.borderLight }]} />
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Invested</Text>
            <Text style={[styles.summaryItemValue, { color: colors.textPrimary }]}>
              ${portfolioValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </Text>
          </View>
          <View style={[styles.summaryDivider, { backgroundColor: colors.borderLight }]} />
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Open</Text>
            <Text style={[styles.summaryItemValue, { color: colors.textPrimary }]}>
              {positions.length}
            </Text>
          </View>
        </View>
      </View>

      {/* Analysis CTA */}
      <TouchableOpacity
        style={[
          styles.analysisBtn,
          {
            backgroundColor: positions.length ? colors.primary : colors.bgSurface,
            borderColor: colors.primary + (positions.length ? "00" : "40"),
          },
        ]}
        onPress={openAnalysis}
        disabled={!positions.length}
        activeOpacity={0.85}
      >
        <BarChart3 size={18} color={positions.length ? colors.textInverse : colors.primary} />
        <Text
          style={[
            styles.analysisBtnText,
            { color: positions.length ? colors.textInverse : colors.primary },
          ]}
        >
          {positions.length ? "Open Strategy Analysis" : "Add positions to analyze"}
        </Text>
      </TouchableOpacity>

      {/* Pending orders */}
      {pendingOrders.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            Pending Orders ({pendingOrders.length})
          </Text>
          {pendingOrders.map((o) => (
            <PendingRow key={o.id} order={o} colors={colors} onCancel={handleCancel} />
          ))}
        </View>
      )}

      {/* Open positions */}
      {positions.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            Open Positions ({positions.length})
          </Text>
          {positions.map((p) => (
            <PositionRow key={p.id} pos={p} colors={colors} onClose={handleClose} />
          ))}
        </View>
      )}

      {/* Empty state */}
      {!hasActivity && (
        <View style={[styles.empty, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
          <Inbox size={40} color={colors.textMuted} />
          <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No open positions</Text>
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>
            Place a trade from the Options tab to see your positions and live P&L here.
          </Text>
        </View>
      )}

      <View style={styles.bottomSpacer} />
    </ScrollView>
  );
}

// ─── Styles ──────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingTop: 8 },
  summaryCard: {
    borderRadius: 18,
    borderWidth: 2,
    padding: 18,
    marginBottom: 14,
    ...Platform.select({
      ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12 },
      android: { elevation: 6 },
    }),
  },
  summaryHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  summaryTitle: { fontSize: 15, fontWeight: "700" },
  equityValue: { fontSize: 32, fontWeight: "800", letterSpacing: -1, marginBottom: 10 },
  pnlRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 14,
  },
  pnlText: { fontSize: 14, fontWeight: "700" },
  summaryGrid: { flexDirection: "row" },
  summaryItem: { flex: 1, alignItems: "center" },
  summaryDivider: { width: 1, marginHorizontal: 4 },
  summaryLabel: {
    fontSize: 10,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  summaryItemValue: { fontSize: 16, fontWeight: "800", letterSpacing: -0.3 },
  analysisBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    marginBottom: 18,
    ...Platform.select({
      ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8 },
      android: { elevation: 2 },
    }),
  },
  analysisBtnText: { fontSize: 15, fontWeight: "700" },
  section: { marginBottom: 8 },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
    ...Platform.select({
      ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4 },
      android: { elevation: 2 },
    }),
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  cardLeft: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  sidePill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  sidePillText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.4 },
  kindPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  kindPillText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.4 },
  cardTitle: { fontSize: 15, fontWeight: "700" },
  sideTag: { fontSize: 12, fontWeight: "800", letterSpacing: 0.4 },
  pnlBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  pnlBadgeText: { fontSize: 13, fontWeight: "800", fontVariant: ["tabular-nums"] },
  metricsGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  metric: { flex: 1 },
  metricLabel: {
    fontSize: 10,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.3,
    marginBottom: 3,
  },
  metricValue: { fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  expiryText: { fontSize: 12, fontWeight: "500", flex: 1 },
  closeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  closeBtnText: { fontSize: 12, fontWeight: "700" },
  empty: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 36,
    alignItems: "center",
    gap: 10,
    marginTop: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: "700" },
  emptyText: { fontSize: 13, fontWeight: "500", textAlign: "center", lineHeight: 19 },
  bottomSpacer: { height: 32 },
});
