import { useMemo, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Dimensions,
} from "react-native";
import { useRouter } from "expo-router";
import Svg, { Line, Polyline, Circle, Rect } from "react-native-svg";
import { ArrowLeft, TrendingUp, TrendingDown, Target } from "lucide-react-native";
import { usePaperTrading, type PaperPosition, type Currency } from "@/hooks/usePaperTrading";
import { useMarketData } from "@/hooks/useMarketData";
import { useTheme } from "@/hooks/useTheme";
import type { ColorPalette } from "@/constants/colors";

// ─── Payoff math (at expiry) ─────────────────────────────────────

/** Intrinsic-value P&L per unit for a position at underlying price S. */
function positionPayoffAt(pos: PaperPosition, s: number): number {
  const intrinsic =
    pos.optionType === "call" ? Math.max(s - pos.strike, 0) : Math.max(pos.strike - s, 0);
  const perUnit = pos.side === "buy" ? intrinsic - pos.entryPrice : pos.entryPrice - intrinsic;
  return perUnit * pos.quantity;
}

function totalPayoffAt(positions: PaperPosition[], s: number): number {
  return positions.reduce((sum, p) => sum + positionPayoffAt(p, s), 0);
}

interface PayoffPoint {
  s: number;
  pnl: number;
}

const CHART_W = Dimensions.get("window").width - 32 - 28; // screen - page padding - card padding
const CHART_H = 200;

export default function AnalysisScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { positions } = usePaperTrading();
  const { data: market } = useMarketData();

  // Currencies present in the book
  const currencies = useMemo(() => {
    const set = new Set<Currency>();
    positions.forEach((p) => set.add(p.currency));
    return Array.from(set);
  }, [positions]);

  const [activeCcy, setActiveCcy] = useState<Currency>(currencies[0] ?? "BTC");
  const ccy = currencies.includes(activeCcy) ? activeCcy : currencies[0] ?? "BTC";

  const legs = useMemo(() => positions.filter((p) => p.currency === ccy), [positions, ccy]);

  const spot = useMemo(() => {
    const id = ccy === "BTC" ? "bitcoin" : "ethereum";
    return market?.find((c) => c.id === id)?.current_price ?? legs[0]?.strike ?? 0;
  }, [market, ccy, legs]);

  // Price range for the payoff (anchored around spot + strikes)
  const { lo, hi } = useMemo(() => {
    const strikes = legs.map((l) => l.strike);
    const anchor = spot > 0 ? spot : strikes[0] ?? 1;
    const minRef = Math.min(anchor, ...(strikes.length ? strikes : [anchor]));
    const maxRef = Math.max(anchor, ...(strikes.length ? strikes : [anchor]));
    const pad = Math.max(anchor * 0.25, (maxRef - minRef) * 0.6, 1);
    return { lo: Math.max(0, minRef - pad), hi: maxRef + pad };
  }, [legs, spot]);

  const points = useMemo<PayoffPoint[]>(() => {
    if (!legs.length || hi <= lo) return [];
    const N = 80;
    const arr: PayoffPoint[] = [];
    for (let i = 0; i <= N; i++) {
      const s = lo + ((hi - lo) * i) / N;
      arr.push({ s, pnl: totalPayoffAt(legs, s) });
    }
    return arr;
  }, [legs, lo, hi]);

  const summary = useMemo(() => {
    if (!points.length) {
      return { maxProfit: 0, maxLoss: 0, breakevens: [] as number[], currentPnl: 0, unlimitedUp: false, unlimitedDown: false };
    }
    let maxProfit = -Infinity;
    let maxLoss = Infinity;
    for (const p of points) {
      if (p.pnl > maxProfit) maxProfit = p.pnl;
      if (p.pnl < maxLoss) maxLoss = p.pnl;
    }
    // Breakevens via zero crossings
    const breakevens: number[] = [];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      if ((a.pnl <= 0 && b.pnl >= 0) || (a.pnl >= 0 && b.pnl <= 0)) {
        const t = a.pnl === b.pnl ? 0 : a.pnl / (a.pnl - b.pnl);
        breakevens.push(a.s + (b.s - a.s) * t);
      }
    }
    const first = points[0];
    const last = points[points.length - 1];
    const unlimitedUp = last.pnl >= maxProfit - 1e-6 && last.pnl > first.pnl;
    const unlimitedDown = first.pnl >= maxProfit - 1e-6 && first.pnl > last.pnl;
    const currentPnl = totalPayoffAt(legs, spot);
    return { maxProfit, maxLoss, breakevens, currentPnl, unlimitedUp, unlimitedDown };
  }, [points, legs, spot]);

  // ── Simulation control ──
  const [movePct, setMovePct] = useState(0);
  const simSpot = spot * (1 + movePct / 100);
  const simPnl = useMemo(() => totalPayoffAt(legs, simSpot), [legs, simSpot]);

  const adjustMove = useCallback((delta: number) => {
    setMovePct((prev) => Math.max(-50, Math.min(50, prev + delta)));
  }, []);

  // Payoff table rows
  const tableRows = useMemo(() => {
    if (!legs.length || hi <= lo) return [];
    const rows: PayoffPoint[] = [];
    const N = 8;
    for (let i = 0; i <= N; i++) {
      const s = lo + ((hi - lo) * i) / N;
      rows.push({ s, pnl: totalPayoffAt(legs, s) });
    }
    return rows;
  }, [legs, lo, hi]);

  if (!legs.length) {
    return (
      <View style={[styles.container, { backgroundColor: colors.bg }]}>
        <Header colors={colors} onBack={() => router.back()} />
        <View style={styles.emptyWrap}>
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>
            No positions to analyze. Place a trade first.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <Header colors={colors} onBack={() => router.back()} title={`${ccy} Strategy`} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Currency toggle */}
        {currencies.length > 1 && (
          <View style={styles.ccyRow}>
            {currencies.map((c) => {
              const active = c === ccy;
              return (
                <TouchableOpacity
                  key={c}
                  style={[
                    styles.ccyTab,
                    { backgroundColor: colors.bgSurface, borderColor: colors.borderLight },
                    active && { backgroundColor: colors.primary + "12", borderColor: colors.primary },
                  ]}
                  onPress={() => setActiveCcy(c)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.ccyTabText, { color: active ? colors.primary : colors.textSecondary }]}>
                    {c}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* ── Payoff P&L Summary ── */}
        <View style={[styles.card, { backgroundColor: colors.bgSurface, borderColor: colors.borderProminent }]}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Payoff Summary</Text>
          <Text style={[styles.cardSub, { color: colors.textMuted }]}>
            At expiry · {legs.length} leg{legs.length > 1 ? "s" : ""} · Spot ${spot.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </Text>
          <View style={styles.summaryGrid}>
            <SummaryCell
              label="Max Profit"
              value={summary.unlimitedUp ? "Unlimited" : `$${summary.maxProfit.toFixed(0)}`}
              color={colors.green}
              colors={colors}
            />
            <SummaryCell
              label="Max Loss"
              value={summary.unlimitedDown ? "Unlimited" : `$${summary.maxLoss.toFixed(0)}`}
              color={colors.red}
              colors={colors}
            />
          </View>
          <View style={styles.summaryGrid}>
            <SummaryCell
              label="Breakeven"
              value={
                summary.breakevens.length
                  ? summary.breakevens.map((b) => `$${b.toFixed(0)}`).join(" / ")
                  : "—"
              }
              color={colors.textPrimary}
              colors={colors}
            />
            <SummaryCell
              label="P&L @ Spot"
              value={`${summary.currentPnl >= 0 ? "+" : ""}$${summary.currentPnl.toFixed(0)}`}
              color={summary.currentPnl >= 0 ? colors.green : colors.red}
              colors={colors}
            />
          </View>
        </View>

        {/* ── Payoff Strategy Chart ── */}
        <View style={[styles.card, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Payoff Chart</Text>
          <Text style={[styles.cardSub, { color: colors.textMuted }]}>
            P&L vs {ccy} price at expiry
          </Text>
          <PayoffChart points={points} spot={spot} colors={colors} />
          <View style={styles.legendRow}>
            <LegendDot color={colors.green} label="Profit" colors={colors} />
            <LegendDot color={colors.red} label="Loss" colors={colors} />
            <LegendDot color={colors.blue} label="Spot" colors={colors} />
          </View>
        </View>

        {/* ── Interactive P&L Simulation ── */}
        <View style={[styles.card, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
          <View style={styles.simHeader}>
            <Target size={16} color={colors.primary} />
            <Text style={[styles.cardTitle, { color: colors.textPrimary, marginBottom: 0 }]}>
              P&L Simulator
            </Text>
          </View>
          <Text style={[styles.cardSub, { color: colors.textMuted }]}>
            Project returns by moving the underlying
          </Text>

          <View style={[styles.simResult, { backgroundColor: simPnl >= 0 ? colors.greenLight : colors.redLight }]}>
            <View>
              <Text style={[styles.simResultLabel, { color: simPnl >= 0 ? colors.green : colors.red }]}>
                Projected P&L
              </Text>
              <Text style={[styles.simResultValue, { color: simPnl >= 0 ? colors.green : colors.red }]}>
                {simPnl >= 0 ? "+" : ""}${simPnl.toFixed(2)}
              </Text>
            </View>
            <View style={styles.simSpotBox}>
              <Text style={[styles.simSpotLabel, { color: colors.textMuted }]}>{ccy} @</Text>
              <Text style={[styles.simSpotValue, { color: colors.textPrimary }]}>
                ${simSpot.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </Text>
              <Text style={[styles.simMoveTag, { color: movePct >= 0 ? colors.green : colors.red }]}>
                {movePct >= 0 ? "+" : ""}{movePct}%
              </Text>
            </View>
          </View>

          {/* Stepper */}
          <View style={styles.stepperRow}>
            <TouchableOpacity
              style={[styles.stepBtn, { backgroundColor: colors.bgHighlight }]}
              onPress={() => adjustMove(-1)}
              activeOpacity={0.7}
            >
              <Text style={[styles.stepBtnText, { color: colors.textPrimary }]}>−1%</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.stepBtnSm, { backgroundColor: colors.bgHighlight }]}
              onPress={() => setMovePct(0)}
              activeOpacity={0.7}
            >
              <Text style={[styles.stepBtnText, { color: colors.textSecondary }]}>Reset</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.stepBtn, { backgroundColor: colors.bgHighlight }]}
              onPress={() => adjustMove(1)}
              activeOpacity={0.7}
            >
              <Text style={[styles.stepBtnText, { color: colors.textPrimary }]}>+1%</Text>
            </TouchableOpacity>
          </View>

          {/* Presets */}
          <View style={styles.presetRow}>
            {[-20, -10, -5, 5, 10, 20].map((p) => {
              const active = movePct === p;
              return (
                <TouchableOpacity
                  key={p}
                  style={[
                    styles.preset,
                    { borderColor: colors.borderLight, backgroundColor: colors.bgElevated },
                    active && { borderColor: colors.primary, backgroundColor: colors.primary + "12" },
                  ]}
                  onPress={() => setMovePct(p)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.presetText, { color: active ? colors.primary : colors.textSecondary }]}>
                    {p > 0 ? "+" : ""}{p}%
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* ── Payoff Table ── */}
        <View style={[styles.card, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Payoff Table</Text>
          <View style={[styles.tableHeader, { borderBottomColor: colors.borderProminent }]}>
            <Text style={[styles.thLeft, { color: colors.textMuted }]}>{ccy} Price</Text>
            <Text style={[styles.thMid, { color: colors.textMuted }]}>Move</Text>
            <Text style={[styles.thRight, { color: colors.textMuted }]}>P&L</Text>
          </View>
          {tableRows.map((r, i) => {
            const move = spot > 0 ? ((r.s - spot) / spot) * 100 : 0;
            const profit = r.pnl >= 0;
            return (
              <View
                key={i}
                style={[
                  styles.tableRow,
                  { borderBottomColor: colors.borderLight },
                  Math.abs(move) < 0.01 && { backgroundColor: colors.blue + "10" },
                ]}
              >
                <Text style={[styles.tdLeft, { color: colors.textPrimary }]}>
                  ${r.s.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </Text>
                <Text style={[styles.tdMid, { color: colors.textSecondary }]}>
                  {move >= 0 ? "+" : ""}{move.toFixed(1)}%
                </Text>
                <Text style={[styles.tdRight, { color: profit ? colors.green : colors.red }]}>
                  {profit ? "+" : ""}${r.pnl.toFixed(0)}
                </Text>
              </View>
            );
          })}
        </View>

        {/* ── Legs ── */}
        <View style={[styles.card, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Strategy Legs</Text>
          {legs.map((l) => (
            <View key={l.id} style={[styles.legRow, { borderBottomColor: colors.borderLight }]}>
              <View style={styles.legLeft}>
                {l.side === "buy" ? (
                  <TrendingUp size={14} color={colors.green} />
                ) : (
                  <TrendingDown size={14} color={colors.red} />
                )}
                <Text style={[styles.legText, { color: colors.textPrimary }]}>
                  {l.side === "buy" ? "Long" : "Short"} ${l.strike.toLocaleString()}{" "}
                  {l.optionType === "call" ? "CE" : "PE"}
                </Text>
              </View>
              <Text style={[styles.legMeta, { color: colors.textMuted }]}>
                {l.quantity} @ ${l.entryPrice.toFixed(2)}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </View>
  );
}

// ─── Payoff Chart (SVG) ──────────────────────────────────────────

function PayoffChart({
  points,
  spot,
  colors,
}: {
  points: PayoffPoint[];
  spot: number;
  colors: ColorPalette;
}) {
  if (points.length < 2) {
    return (
      <View style={[styles.chartEmpty, { height: CHART_H }]}>
        <Text style={{ color: colors.textMuted }}>Not enough data</Text>
      </View>
    );
  }

  const xs = points.map((p) => p.s);
  const ys = points.map((p) => p.pnl);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys, 0);
  const minY = Math.min(...ys, 0);
  const rangeY = maxY - minY || 1;
  const pad = 6;

  const xOf = (s: number) => pad + ((s - minX) / (maxX - minX || 1)) * (CHART_W - pad * 2);
  const yOf = (v: number) => pad + (1 - (v - minY) / rangeY) * (CHART_H - pad * 2);

  const zeroY = yOf(0);
  const spotX = xOf(Math.max(minX, Math.min(maxX, spot)));

  // Split payoff line into profit (green) / loss (red) segments at zero crossings
  const segments: { color: string; pts: string }[] = [];
  let cur: { color: string; coords: string[] } | null = null;
  const colorFor = (v: number) => (v >= 0 ? colors.green : colors.red);

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const c = colorFor(p.pnl);
    const coord = `${xOf(p.s)},${yOf(p.pnl)}`;
    if (!cur) {
      cur = { color: c, coords: [coord] };
    } else if (c === cur.color) {
      cur.coords.push(coord);
    } else {
      // zero crossing — interpolate point at pnl=0
      const prev = points[i - 1];
      const t = prev.pnl === p.pnl ? 0 : prev.pnl / (prev.pnl - p.pnl);
      const crossS = prev.s + (p.s - prev.s) * t;
      const crossCoord = `${xOf(crossS)},${yOf(0)}`;
      cur.coords.push(crossCoord);
      segments.push({ color: cur.color, pts: cur.coords.join(" ") });
      cur = { color: c, coords: [crossCoord, coord] };
    }
  }
  if (cur) segments.push({ color: cur.color, pts: cur.coords.join(" ") });

  return (
    <Svg width={CHART_W} height={CHART_H}>
      {/* profit/loss background bands */}
      <Rect x={0} y={pad} width={CHART_W} height={Math.max(0, zeroY - pad)} fill={colors.green} opacity={0.05} />
      <Rect x={0} y={zeroY} width={CHART_W} height={Math.max(0, CHART_H - pad - zeroY)} fill={colors.red} opacity={0.05} />

      {/* zero line */}
      <Line x1={pad} y1={zeroY} x2={CHART_W - pad} y2={zeroY} stroke={colors.textMuted} strokeWidth={1} strokeDasharray="4 4" />

      {/* spot line */}
      <Line x1={spotX} y1={pad} x2={spotX} y2={CHART_H - pad} stroke={colors.blue} strokeWidth={1.5} strokeDasharray="3 3" />
      <Circle cx={spotX} cy={zeroY} r={3} fill={colors.blue} />

      {/* payoff segments */}
      {segments.map((seg, i) => (
        <Polyline
          key={i}
          points={seg.pts}
          fill="none"
          stroke={seg.color}
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ))}
    </Svg>
  );
}

// ─── Small components ────────────────────────────────────────────

function Header({
  colors,
  onBack,
  title = "Strategy Analysis",
}: {
  colors: ColorPalette;
  onBack: () => void;
  title?: string;
}) {
  return (
    <View style={[styles.header, { backgroundColor: colors.bgSurface, borderBottomColor: colors.borderLight }]}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
        <ArrowLeft size={22} color={colors.textPrimary} />
      </TouchableOpacity>
      <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>{title}</Text>
      <View style={styles.backBtn} />
    </View>
  );
}

function SummaryCell({
  label,
  value,
  color,
  colors,
}: {
  label: string;
  value: string;
  color: string;
  colors: ColorPalette;
}) {
  return (
    <View style={[styles.summaryCell, { backgroundColor: colors.bgHighlight }]}>
      <Text style={[styles.summaryCellLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.summaryCellValue, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

function LegendDot({ color, label, colors }: { color: string; label: string; colors: ColorPalette }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={[styles.legendText, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingTop: Platform.OS === "ios" ? 56 : 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  backBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: "center", alignItems: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 18, fontWeight: "700", letterSpacing: -0.3 },
  content: { padding: 16, paddingTop: 12 },
  ccyRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  ccyTab: { flex: 1, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5, alignItems: "center" },
  ccyTabText: { fontSize: 14, fontWeight: "700" },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
    ...Platform.select({
      ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8 },
      android: { elevation: 2 },
    }),
  },
  cardTitle: { fontSize: 16, fontWeight: "800", letterSpacing: -0.3, marginBottom: 2 },
  cardSub: { fontSize: 12, fontWeight: "500", marginBottom: 14 },
  summaryGrid: { flexDirection: "row", gap: 10, marginBottom: 10 },
  summaryCell: { flex: 1, borderRadius: 12, padding: 12 },
  summaryCellLabel: {
    fontSize: 10,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 5,
  },
  summaryCellValue: { fontSize: 17, fontWeight: "800", letterSpacing: -0.4 },
  legendRow: { flexDirection: "row", gap: 16, marginTop: 12, justifyContent: "center" },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 9, height: 9, borderRadius: 4.5 },
  legendText: { fontSize: 11, fontWeight: "600" },
  chartEmpty: { alignItems: "center", justifyContent: "center" },
  simHeader: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 2 },
  simResult: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
  },
  simResultLabel: { fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 4 },
  simResultValue: { fontSize: 26, fontWeight: "800", letterSpacing: -0.8 },
  simSpotBox: { alignItems: "flex-end" },
  simSpotLabel: { fontSize: 10, fontWeight: "600", textTransform: "uppercase" },
  simSpotValue: { fontSize: 16, fontWeight: "800", letterSpacing: -0.3 },
  simMoveTag: { fontSize: 13, fontWeight: "700", marginTop: 2 },
  stepperRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  stepBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: "center" },
  stepBtnSm: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: "center" },
  stepBtnText: { fontSize: 14, fontWeight: "700" },
  presetRow: { flexDirection: "row", gap: 7 },
  preset: { flex: 1, paddingVertical: 9, borderRadius: 10, borderWidth: 1.5, alignItems: "center" },
  presetText: { fontSize: 12, fontWeight: "700" },
  tableHeader: { flexDirection: "row", paddingBottom: 10, borderBottomWidth: 2, marginBottom: 4 },
  thLeft: { flex: 1, fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.3 },
  thMid: { width: 70, fontSize: 11, fontWeight: "700", textAlign: "center", textTransform: "uppercase", letterSpacing: 0.3 },
  thRight: { width: 80, fontSize: 11, fontWeight: "700", textAlign: "right", textTransform: "uppercase", letterSpacing: 0.3 },
  tableRow: { flexDirection: "row", alignItems: "center", paddingVertical: 11, borderBottomWidth: 1, paddingHorizontal: 4, borderRadius: 4 },
  tdLeft: { flex: 1, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  tdMid: { width: 70, fontSize: 13, fontWeight: "600", textAlign: "center", fontVariant: ["tabular-nums"] },
  tdRight: { width: 80, fontSize: 14, fontWeight: "800", textAlign: "right", fontVariant: ["tabular-nums"] },
  legRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  legLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  legText: { fontSize: 14, fontWeight: "700" },
  legMeta: { fontSize: 12, fontWeight: "500", fontVariant: ["tabular-nums"] },
  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  emptyText: { fontSize: 14, fontWeight: "500", textAlign: "center" },
  bottomSpacer: { height: 32 },
});
