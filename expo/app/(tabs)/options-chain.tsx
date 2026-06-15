import { useState, useMemo, useCallback, memo, useEffect, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  Platform,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { ChevronRight, Wallet, TrendingUp, TrendingDown, RotateCcw, Briefcase } from "lucide-react-native";
import { useInstruments, useBookSummary } from "@/hooks/useOptionsData";
import { useMarketData } from "@/hooks/useMarketData";
import { usePaperTrading, type Currency, type OptionType, type PlaceOrderParams } from "@/hooks/usePaperTrading";
import { useDebouncedCallback } from "@/hooks/useDebounce";
import { useTheme } from "@/hooks/useTheme";
import { Shimmer } from "@/components/SkeletonLoader";
import OrderModal, { type OrderDraft } from "@/components/OrderModal";
import type { DeribitInstrument, DeribitSummaryEntry } from "@/services/api";
import type { ColorPalette } from "@/constants/colors";

// ─── Helpers ─────────────────────────────────────────────────────

interface ExpiryGroup {
  timestamp: number;
  label: string;
  daysToExpiry: number;
  instruments: DeribitInstrument[];
}

/** Group instruments by expiry date, sorted nearest-first */
function groupByExpiry(instruments: DeribitInstrument[]): ExpiryGroup[] {
  const map = new Map<number, DeribitInstrument[]>();
  for (const inst of instruments) {
    if (!inst.is_active) continue;
    const t = inst.expiration_timestamp;
    const list = map.get(t) ?? [];
    list.push(inst);
    map.set(t, list);
  }
  const groups: ExpiryGroup[] = [];
  const now = Date.now();
  for (const [ts, list] of map) {
    // Sort by strike ascending within each expiry
    list.sort((a, b) => a.strike - b.strike);
    const date = new Date(ts);
    groups.push({
      timestamp: ts,
      label: date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      daysToExpiry: Math.ceil((ts - now) / (1000 * 60 * 60 * 24)),
      instruments: list,
    });
  }
  groups.sort((a, b) => a.timestamp - b.timestamp);
  return groups;
}

interface ChainRow {
  strike: number;
  call: DeribitInstrument | null;
  put: DeribitInstrument | null;
  callSummary: DeribitSummaryEntry | null;
  putSummary: DeribitSummaryEntry | null;
}

function buildChain(
  instruments: DeribitInstrument[],
  summaries: DeribitSummaryEntry[],
): ChainRow[] {
  const strikeMap = new Map<number, { call: DeribitInstrument | null; put: DeribitInstrument | null }>();
  for (const inst of instruments) {
    const entry = strikeMap.get(inst.strike) ?? { call: null, put: null };
    if (inst.option_type === "call") entry.call = inst;
    else entry.put = inst;
    strikeMap.set(inst.strike, entry);
  }

  const summaryMap = new Map<string, DeribitSummaryEntry>();
  for (const s of summaries) {
    summaryMap.set(s.instrument_name, s);
  }

  const rows: ChainRow[] = [];
  for (const [strike, { call, put }] of strikeMap) {
    rows.push({
      strike,
      call,
      put,
      callSummary: call ? (summaryMap.get(call.instrument_name) ?? null) : null,
      putSummary: put ? (summaryMap.get(put.instrument_name) ?? null) : null,
    });
  }
  rows.sort((a, b) => a.strike - b.strike);
  return rows;
}

// ─── Memoized Sub-Components ─────────────────────────────────────

interface OptionCellProps {
  instrument: DeribitInstrument;
  summary: DeribitSummaryEntry | null;
  type: OptionType;
  currency: Currency;
  strike: number;
  expiryTimestamp: number;
  expiryLabel: string;
  spot: number;
  colors: ColorPalette;
  onSelect: (draft: OrderDraft) => void;
}

const OptionCell = memo(function OptionCell({
  instrument,
  summary,
  type,
  currency,
  strike,
  expiryTimestamp,
  expiryLabel,
  spot,
  colors,
  onSelect,
}: OptionCellProps) {
  const bid = summary?.bid_price ?? 0;
  const ask = summary?.ask_price ?? 0;
  const last = summary?.last ?? 0;
  const mark = summary?.mark_price ?? 0;
  const change = summary?.change_price ?? 0;
  const iv = summary?.mark_iv;
  const hasData = bid > 0 || ask > 0 || mark > 0;

  const typeColor = type === "call" ? colors.green : colors.red;

  if (!hasData) {
    return (
      <View style={[styles.optionCell, { borderColor: colors.borderLight }]}>
        <Text style={[styles.noDataText, { color: colors.textMuted }]}>--</Text>
      </View>
    );
  }

  return (
    <TouchableOpacity
      style={[styles.optionCell, styles.optionCellTappable, { borderColor: typeColor + "22", backgroundColor: typeColor + "08" }]}
      onPress={() =>
        onSelect({
          currency,
          instrumentName: instrument.instrument_name,
          strike,
          optionType: type,
          expiryTimestamp,
          expiryLabel,
          bid,
          ask,
          mark,
          spot,
        })
      }
      activeOpacity={0.6}
    >
      <View style={styles.optionPrices}>
        <View style={styles.priceRow}>
          <Text style={[styles.priceLabel, { color: colors.textMuted }]}>Bid</Text>
          <Text style={[styles.priceValue, { color: colors.textPrimary }]}>
            {bid.toFixed(bid < 0.01 ? 4 : 2)}
          </Text>
        </View>
        <View style={styles.priceRow}>
          <Text style={[styles.priceLabel, { color: colors.textMuted }]}>Ask</Text>
          <Text style={[styles.priceValue, { color: colors.textPrimary }]}>
            {ask.toFixed(ask < 0.01 ? 4 : 2)}
          </Text>
        </View>
        <View style={styles.priceRow}>
          <Text style={[styles.priceLabel, { color: colors.textMuted }]}>
            {iv !== undefined ? "IV" : "Last"}
          </Text>
          <Text style={[
            styles.priceValue,
            { color: iv !== undefined ? colors.textSecondary : change >= 0 ? colors.green : colors.red },
          ]}>
            {iv !== undefined ? `${(iv * 100).toFixed(0)}%` : last.toFixed(last < 0.01 ? 4 : 2)}
          </Text>
        </View>
      </View>

      <View style={[styles.tradeButton, { backgroundColor: typeColor + "1A", borderColor: typeColor + "30" }]}>
        <Text style={[styles.tradeButtonText, { color: typeColor }]}>Trade</Text>
        <ChevronRight size={11} color={typeColor} />
      </View>
    </TouchableOpacity>
  );
});

// ─── Main Screen ─────────────────────────────────────────────────

export default function OptionsChainScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { balance, positions, pendingOrders, placeOrder, portfolioValue, totalPnl, updateMarkPrices, resetPortfolio } = usePaperTrading();

  const [selectedCoin, setSelectedCoin] = useState<Currency>("BTC");
  const [selectedExpiry, setSelectedExpiry] = useState<number | null>(null);
  const [orderDraft, setOrderDraft] = useState<OrderDraft | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const { data: instruments, isLoading: instLoading, refetch: refetchInst } = useInstruments(selectedCoin);
  const { data: bookSummary, isLoading: bookLoading, refetch: refetchBook, isRefetching } = useBookSummary(selectedCoin);
  const { data: market } = useMarketData();

  const spot = useMemo(() => {
    const id = selectedCoin === "BTC" ? "bitcoin" : "ethereum";
    return market?.find((c) => c.id === id)?.current_price ?? 0;
  }, [market, selectedCoin]);

  const isLoading = instLoading || bookLoading;

  const expiryGroups = useMemo(() => {
    if (!instruments?.length) return [];
    return groupByExpiry(instruments);
  }, [instruments]);

  // Auto-select nearest expiry
  const activeExpiry = selectedExpiry ?? expiryGroups[0]?.timestamp ?? null;
  const activeGroup = useMemo(
    () => expiryGroups.find((g) => g.timestamp === activeExpiry) ?? null,
    [expiryGroups, activeExpiry],
  );

  const chain = useMemo(() => {
    if (!activeGroup?.instruments?.length) return [];
    return buildChain(activeGroup.instruments, bookSummary ?? []);
  }, [activeGroup, bookSummary]);

  // Update mark prices for open positions
  useEffect(() => {
    if (!bookSummary?.length) return;
    const markPrices = new Map<string, number>();
    for (const s of bookSummary) {
      if (s.mark_price > 0) markPrices.set(s.instrument_name, s.mark_price);
    }
    updateMarkPrices(markPrices);
  }, [bookSummary, updateMarkPrices]);

  const handleRefresh = useDebouncedCallback(() => {
    refetchInst();
    refetchBook();
  }, 3000);

  const onSelectCoin = useCallback((c: Currency) => {
    setSelectedCoin(c);
    setSelectedExpiry(null);
  }, []);

  const onSelectExpiry = useCallback((ts: number) => setSelectedExpiry(ts), []);

  const handleSelect = useCallback((draft: OrderDraft) => {
    setOrderDraft(draft);
    setModalVisible(true);
  }, []);

  const handleCloseModal = useCallback(() => setModalVisible(false), []);

  const handleSubmitOrder = useCallback(
    (params: PlaceOrderParams) => {
      const res = placeOrder(params);
      if (res.ok) {
        setModalVisible(false);
        // Route the user to their live Positions tab
        setTimeout(() => router.push("/(tabs)/positions"), 250);
      }
      return res;
    },
    [placeOrder, router],
  );

  const handleReset = useCallback(() => {
    Alert.alert(
      "Reset Portfolio",
      "Reset your paper trading balance to $100,000 and clear all positions?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Reset", style: "destructive", onPress: resetPortfolio },
      ],
    );
  }, [resetPortfolio]);

  const totalEquity = balance + portfolioValue;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={handleRefresh}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      {/* ── Portfolio Summary ─────────────────────────────────── */}
      <View style={[styles.portfolioCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderProminent }]}>
        <View style={styles.portfolioHeader}>
          <Wallet size={18} color={colors.primary} />
          <Text style={[styles.portfolioTitle, { color: colors.primary }]}>Paper Trading</Text>
          <TouchableOpacity onPress={handleReset} style={styles.resetBtn} activeOpacity={0.6}>
            <RotateCcw size={14} color={colors.textMuted} />
          </TouchableOpacity>
        </View>
        <View style={styles.portfolioGrid}>
          <View style={styles.portfolioItem}>
            <Text style={[styles.portfolioLabel, { color: colors.textMuted }]}>Balance</Text>
            <Text style={[styles.portfolioValue, { color: colors.textPrimary }]}>
              ${balance.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </Text>
          </View>
          <View style={[styles.portfolioDivider, { backgroundColor: colors.borderLight }]} />
          <View style={styles.portfolioItem}>
            <Text style={[styles.portfolioLabel, { color: colors.textMuted }]}>Positions</Text>
            <Text style={[styles.portfolioValue, { color: colors.textPrimary }]}>
              ${portfolioValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </Text>
          </View>
          <View style={[styles.portfolioDivider, { backgroundColor: colors.borderLight }]} />
          <View style={styles.portfolioItem}>
            <Text style={[styles.portfolioLabel, { color: colors.textMuted }]}>Equity</Text>
            <Text style={[styles.portfolioValue, { color: colors.textPrimary }]}>
              ${totalEquity.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </Text>
          </View>
        </View>
        <View style={[styles.pnlRow, { backgroundColor: totalPnl >= 0 ? colors.greenLight : colors.redLight }]}>
          {totalPnl >= 0 ? (
            <TrendingUp size={13} color={colors.green} />
          ) : (
            <TrendingDown size={13} color={colors.red} />
          )}
          <Text style={[styles.pnlText, { color: totalPnl >= 0 ? colors.green : colors.red }]}>
            {totalPnl >= 0 ? "+" : ""}${totalPnl.toFixed(2)}
          </Text>
          <Text style={[styles.pnlLabel, { color: totalPnl >= 0 ? colors.green : colors.red }]}>Unrealized P&L</Text>
        </View>
      </View>

      {/* ── Coin Selector ────────────────────────────────────── */}
      <View style={styles.coinSelector}>
        {(["BTC", "ETH"] as Currency[]).map((c) => (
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
              {c} Options
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Expiry Selector ──────────────────────────────────── */}
      {expiryGroups.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.expiryScroller}
          style={styles.expiryScroll}
        >
          {expiryGroups.map((group) => {
            const isActive = group.timestamp === activeExpiry;
            return (
              <TouchableOpacity
                key={group.timestamp}
                style={[
                  styles.expiryChip,
                  {
                    backgroundColor: isActive ? colors.primary : colors.bgSurface,
                    borderColor: isActive ? colors.primary : colors.borderLight,
                  },
                ]}
                onPress={() => onSelectExpiry(group.timestamp)}
                activeOpacity={0.7}
              >
                <Text style={[
                  styles.expiryChipDate,
                  { color: isActive ? colors.textInverse : colors.textPrimary },
                ]}>
                  {group.label}
                </Text>
                <Text style={[
                  styles.expiryChipDays,
                  { color: isActive ? colors.textInverse + "CC" : colors.textMuted },
                ]}>
                  {group.daysToExpiry}d
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* ── Options Chain Table ──────────────────────────────── */}
      {isLoading && !chain.length ? (
        <View style={styles.skeletonContainer}>
          <ChainSkeletonMemo />
        </View>
      ) : chain.length > 0 ? (
        <View style={[styles.chainContainer, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
          {/* Table Header */}
          <View style={[styles.chainHeader, { borderBottomColor: colors.borderProminent }]}>
            <Text style={[styles.chainHeaderText, { color: colors.textMuted, flex: 1, textAlign: "left" }]}>Calls</Text>
            <Text style={[styles.chainHeaderText, { color: colors.textPrimary, flex: 0.6, textAlign: "center" }]}>Strike</Text>
            <Text style={[styles.chainHeaderText, { color: colors.textMuted, flex: 1, textAlign: "right" }]}>Puts</Text>
          </View>

          {/* Chain Rows */}
          {chain.map((row) => (
            <View key={`${row.strike}-${activeExpiry}`}>
              <View style={[styles.chainRow, { borderBottomColor: colors.borderLight }]}>
                {/* Calls (left side) */}
                <View style={styles.chainSide}>
                  {row.call ? (
                    <OptionCellMemo
                      instrument={row.call}
                      summary={row.callSummary}
                      type="call"
                      currency={selectedCoin}
                      strike={row.strike}
                      expiryTimestamp={activeExpiry ?? 0}
                      expiryLabel={activeGroup?.label ?? ""}
                      spot={spot}
                      colors={colors}
                      onSelect={handleSelect}
                    />
                  ) : (
                    <View style={[styles.optionCell, { borderColor: colors.borderLight }]}>
                      <Text style={[styles.noDataText, { color: colors.textMuted }]}>--</Text>
                    </View>
                  )}
                </View>

                {/* Strike (center) */}
                <View style={[styles.strikeColumn, { borderColor: colors.borderLight }]}>
                  <Text style={[styles.strikeText, { color: colors.textPrimary }]}>
                    ${row.strike.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </Text>
                </View>

                {/* Puts (right side) */}
                <View style={styles.chainSide}>
                  {row.put ? (
                    <OptionCellMemo
                      instrument={row.put}
                      summary={row.putSummary}
                      type="put"
                      currency={selectedCoin}
                      strike={row.strike}
                      expiryTimestamp={activeExpiry ?? 0}
                      expiryLabel={activeGroup?.label ?? ""}
                      spot={spot}
                      colors={colors}
                      onSelect={handleSelect}
                    />
                  ) : (
                    <View style={[styles.optionCell, { borderColor: colors.borderLight }]}>
                      <Text style={[styles.noDataText, { color: colors.textMuted }]}>--</Text>
                    </View>
                  )}
                </View>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <View style={[styles.emptyState, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>
            No options data available for this expiry
          </Text>
        </View>
      )}

      {/* ── Positions Link ───────────────────────────────────── */}
      {(positions.length > 0 || pendingOrders.length > 0) && (
        <TouchableOpacity
          style={[styles.positionsLink, { backgroundColor: colors.bgSurface, borderColor: colors.borderProminent }]}
          onPress={() => router.push("/(tabs)/positions")}
          activeOpacity={0.8}
        >
          <View style={[styles.positionsLinkIcon, { backgroundColor: colors.primary + "14" }]}>
            <Briefcase size={18} color={colors.primary} />
          </View>
          <View style={styles.positionsLinkBody}>
            <Text style={[styles.positionsLinkTitle, { color: colors.textPrimary }]}>
              View Positions
            </Text>
            <Text style={[styles.positionsLinkSub, { color: colors.textMuted }]}>
              {positions.length} open · {pendingOrders.length} pending
            </Text>
          </View>
          <ChevronRight size={20} color={colors.textMuted} />
        </TouchableOpacity>
      )}

      <OrderModal
        visible={modalVisible}
        draft={orderDraft}
        balance={balance}
        onClose={handleCloseModal}
        onSubmit={handleSubmitOrder}
      />

      <View style={styles.bottomSpacer} />
    </ScrollView>
  );
}

// ─── Chain Skeleton ──────────────────────────────────────────────

const ChainSkeleton = memo(function ChainSkeleton() {
  return (
    <View style={styles.skeletonChain}>
      {Array.from({ length: 8 }).map((_, i) => (
        <View key={i} style={styles.skeletonRow}>
          <Shimmer width="35%" height={48} borderRadius={8} />
          <Shimmer width={40} height={24} borderRadius={6} />
          <Shimmer width="35%" height={48} borderRadius={8} />
        </View>
      ))}
    </View>
  );
});
const ChainSkeletonMemo = ChainSkeleton;
const OptionCellMemo = OptionCell;

// ─── Styles ──────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingTop: 8,
  },
  // Portfolio
  portfolioCard: {
    borderRadius: 18,
    borderWidth: 2,
    padding: 16,
    marginBottom: 16,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
      },
      android: { elevation: 6 },
    }),
  },
  portfolioHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  portfolioTitle: {
    fontSize: 15,
    fontWeight: "700",
    flex: 1,
  },
  resetBtn: {
    padding: 6,
    borderRadius: 8,
  },
  portfolioGrid: {
    flexDirection: "row",
    marginBottom: 12,
  },
  portfolioItem: {
    flex: 1,
    alignItems: "center",
  },
  portfolioDivider: {
    width: 1,
    marginHorizontal: 4,
  },
  portfolioLabel: {
    fontSize: 10,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  portfolioValue: {
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  pnlRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
  },
  pnlText: {
    fontSize: 14,
    fontWeight: "700",
  },
  pnlLabel: {
    fontSize: 11,
    fontWeight: "500",
  },
  // Coin Selector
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
  // Expiry Selector
  expiryScroll: {
    marginBottom: 14,
  },
  expiryScroller: {
    gap: 8,
    paddingRight: 16,
  },
  expiryChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    minWidth: 72,
  },
  expiryChipDate: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  expiryChipDays: {
    fontSize: 10,
    fontWeight: "600",
    marginTop: 1,
  },
  // Chain
  chainContainer: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 16,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
      android: { elevation: 3 },
    }),
  },
  chainHeader: {
    flexDirection: "row",
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 2,
  },
  chainHeaderText: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  chainRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
  },
  chainSide: {
    flex: 1,
  },
  strikeColumn: {
    width: 90,
    justifyContent: "center",
    alignItems: "center",
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingVertical: 6,
  },
  strikeText: {
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  // Option Cell
  optionCell: {
    paddingVertical: 6,
    paddingHorizontal: 8,
    gap: 4,
    minHeight: 100,
    justifyContent: "center",
  },
  optionCellTappable: {
    margin: 5,
    borderRadius: 10,
    borderWidth: 1,
    minHeight: 92,
  },
  optionPrices: {
    gap: 2,
  },
  priceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  priceLabel: {
    fontSize: 9,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  priceValue: {
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  tradeButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 4,
    alignSelf: "stretch",
  },
  tradeButtonText: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  noDataText: {
    fontSize: 12,
    fontWeight: "500",
    textAlign: "center",
  },
  // Positions link
  positionsLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 2,
    padding: 14,
    marginTop: 4,
    ...Platform.select({
      ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 },
      android: { elevation: 3 },
    }),
  },
  positionsLinkIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  positionsLinkBody: { flex: 1 },
  positionsLinkTitle: { fontSize: 15, fontWeight: "700" },
  positionsLinkSub: { fontSize: 12, fontWeight: "500", marginTop: 2 },
  // Positions
  positionsSection: {
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  positionCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 4,
      },
      android: { elevation: 2 },
    }),
  },
  positionInfo: {
    flex: 1,
  },
  positionTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  positionType: {
    fontSize: 14,
    fontWeight: "700",
  },
  positionBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  positionBadgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  positionDetails: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  positionDetail: {
    fontSize: 11,
    fontWeight: "500",
  },
  closeButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  closeButtonText: {
    fontSize: 11,
    fontWeight: "700",
  },
  // Skeleton
  skeletonContainer: {
    paddingTop: 4,
  },
  skeletonChain: {
    gap: 6,
  },
  skeletonRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  // Empty
  emptyState: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 40,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 14,
    fontWeight: "500",
  },
  bottomSpacer: {
    height: 32,
  },
});
