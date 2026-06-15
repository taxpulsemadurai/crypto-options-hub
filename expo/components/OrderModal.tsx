import { memo, useState, useEffect, useMemo, useCallback } from "react";
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Platform,
  Pressable,
} from "react-native";
import { X, Minus, Plus, TrendingUp, TrendingDown } from "lucide-react-native";
import { useTheme } from "@/hooks/useTheme";
import { computeSellerMargin } from "@/services/api";
import type {
  Currency,
  OptionType,
  OrderSide,
  OrderKind,
  PlaceOrderParams,
} from "@/hooks/usePaperTrading";

export interface OrderDraft {
  currency: Currency;
  instrumentName: string;
  strike: number;
  optionType: OptionType;
  expiryTimestamp: number;
  expiryLabel: string;
  bid: number;
  ask: number;
  mark: number;
  spot: number;
}

interface OrderModalProps {
  visible: boolean;
  draft: OrderDraft | null;
  balance: number;
  onClose: () => void;
  onSubmit: (params: PlaceOrderParams) => { ok: boolean; message: string };
}

const ORDER_KINDS: { key: OrderKind; label: string }[] = [
  { key: "market", label: "Market" },
  { key: "limit", label: "Limit" },
  { key: "stop", label: "Stop Loss" },
];

const OrderModal = memo(function OrderModal({
  visible,
  draft,
  balance,
  onClose,
  onSubmit,
}: OrderModalProps) {
  const { colors } = useTheme();
  const [side, setSide] = useState<OrderSide>("buy");
  const [orderKind, setOrderKind] = useState<OrderKind>("market");
  const [qty, setQty] = useState<string>("1");
  const [triggerPrice, setTriggerPrice] = useState<string>("");
  const [feedback, setFeedback] = useState<string>("");

  // Reset form whenever a new draft opens
  useEffect(() => {
    if (visible && draft) {
      setSide("buy");
      setOrderKind("market");
      setQty("1");
      const seed = draft.optionType === "call" ? draft.ask : draft.bid;
      setTriggerPrice((seed || draft.mark || 0).toFixed(2));
      setFeedback("");
    }
  }, [visible, draft]);

  const quantity = Math.max(0, parseFloat(qty) || 0);
  const trigger = Math.max(0, parseFloat(triggerPrice) || 0);

  // Quote price used for market fills / cost estimate
  const quotePrice = useMemo(() => {
    if (!draft) return 0;
    if (orderKind === "market") {
      return side === "buy" ? draft.ask || draft.mark : draft.bid || draft.mark;
    }
    return trigger;
  }, [draft, orderKind, side, trigger]);

  const sellerMargin = useMemo(() => {
    if (!draft) return 0;
    return computeSellerMargin({
      optionType: draft.optionType,
      strike: draft.strike,
      spot: draft.spot,
      markPrice: draft.mark || quotePrice,
    });
  }, [draft, quotePrice]);

  // Buyers pay premium; sellers post margin
  const perUnitCost = side === "buy" ? quotePrice : sellerMargin;
  const totalCost = perUnitCost * quantity;
  const insufficient = totalCost > balance;

  const adjustQty = useCallback((delta: number) => {
    setQty((prev) => {
      const v = Math.max(0.01, (parseFloat(prev) || 0) + delta);
      return v % 1 === 0 ? v.toFixed(0) : v.toFixed(2);
    });
  }, []);

  const handleSubmit = useCallback(() => {
    if (!draft) return;
    if (quantity <= 0) {
      setFeedback("Enter a valid quantity.");
      return;
    }
    if (orderKind !== "market" && trigger <= 0) {
      setFeedback("Enter a valid trigger price.");
      return;
    }
    const res = onSubmit({
      currency: draft.currency,
      instrumentName: draft.instrumentName,
      strike: draft.strike,
      optionType: draft.optionType,
      side,
      orderKind,
      expiryTimestamp: draft.expiryTimestamp,
      expiryLabel: draft.expiryLabel,
      price: orderKind === "market" ? quotePrice : draft.mark || quotePrice,
      triggerPrice: orderKind === "market" ? undefined : trigger,
      quantity,
    });
    if (res.ok) {
      onClose();
    } else {
      setFeedback(res.message);
    }
  }, [draft, quantity, orderKind, trigger, side, quotePrice, onSubmit, onClose]);

  if (!draft) return null;

  const accent = side === "buy" ? colors.green : colors.red;
  const accentLight = side === "buy" ? colors.greenLight : colors.redLight;
  const typeColor = draft.optionType === "call" ? colors.green : colors.red;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: colors.bgSurface }]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={[styles.typeBadge, { backgroundColor: typeColor + "18" }]}>
                <Text style={[styles.typeBadgeText, { color: typeColor }]}>
                  {draft.optionType.toUpperCase()}
                </Text>
              </View>
              <View>
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
                  {draft.currency} ${draft.strike.toLocaleString()}
                </Text>
                <Text style={[styles.headerSub, { color: colors.textMuted }]}>
                  {draft.expiryLabel}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeIcon} activeOpacity={0.6}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Live quotes */}
          <View style={[styles.quoteRow, { borderColor: colors.borderLight }]}>
            <View style={styles.quoteItem}>
              <Text style={[styles.quoteLabel, { color: colors.textMuted }]}>Bid</Text>
              <Text style={[styles.quoteValue, { color: colors.textPrimary }]}>
                ${draft.bid.toFixed(2)}
              </Text>
            </View>
            <View style={styles.quoteItem}>
              <Text style={[styles.quoteLabel, { color: colors.textMuted }]}>Mark</Text>
              <Text style={[styles.quoteValue, { color: colors.textPrimary }]}>
                ${draft.mark.toFixed(2)}
              </Text>
            </View>
            <View style={styles.quoteItem}>
              <Text style={[styles.quoteLabel, { color: colors.textMuted }]}>Ask</Text>
              <Text style={[styles.quoteValue, { color: colors.textPrimary }]}>
                ${draft.ask.toFixed(2)}
              </Text>
            </View>
          </View>

          {/* Buy / Sell toggle */}
          <View style={[styles.segment, { backgroundColor: colors.bgHighlight }]}>
            {(["buy", "sell"] as OrderSide[]).map((s) => {
              const active = side === s;
              const c = s === "buy" ? colors.green : colors.red;
              return (
                <TouchableOpacity
                  key={s}
                  style={[styles.segmentBtn, active && { backgroundColor: c }]}
                  onPress={() => setSide(s)}
                  activeOpacity={0.8}
                >
                  {s === "buy" ? (
                    <TrendingUp size={14} color={active ? colors.textInverse : c} />
                  ) : (
                    <TrendingDown size={14} color={active ? colors.textInverse : c} />
                  )}
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? colors.textInverse : c },
                    ]}
                  >
                    {s === "buy" ? "Buy" : "Sell"}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Order type tabs */}
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Order Type</Text>
          <View style={styles.kindRow}>
            {ORDER_KINDS.map((k) => {
              const active = orderKind === k.key;
              return (
                <TouchableOpacity
                  key={k.key}
                  style={[
                    styles.kindBtn,
                    { borderColor: colors.borderLight, backgroundColor: colors.bgElevated },
                    active && { borderColor: colors.primary, backgroundColor: colors.primary + "12" },
                  ]}
                  onPress={() => setOrderKind(k.key)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.kindText,
                      { color: active ? colors.primary : colors.textSecondary },
                    ]}
                  >
                    {k.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Trigger price (limit / stop) */}
          {orderKind !== "market" && (
            <View style={styles.field}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {orderKind === "limit" ? "Limit Price ($)" : "Stop Price ($)"}
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.bgElevated,
                    borderColor: colors.borderLight,
                    color: colors.textPrimary,
                  },
                ]}
                value={triggerPrice}
                onChangeText={setTriggerPrice}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={colors.textMuted}
              />
            </View>
          )}

          {/* Quantity stepper */}
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Quantity</Text>
          <View style={styles.qtyRow}>
            <TouchableOpacity
              style={[styles.qtyBtn, { backgroundColor: colors.bgHighlight }]}
              onPress={() => adjustQty(-1)}
              activeOpacity={0.7}
            >
              <Minus size={18} color={colors.textPrimary} />
            </TouchableOpacity>
            <TextInput
              style={[
                styles.qtyInput,
                {
                  backgroundColor: colors.bgElevated,
                  borderColor: colors.borderLight,
                  color: colors.textPrimary,
                },
              ]}
              value={qty}
              onChangeText={setQty}
              keyboardType="decimal-pad"
            />
            <TouchableOpacity
              style={[styles.qtyBtn, { backgroundColor: colors.bgHighlight }]}
              onPress={() => adjustQty(1)}
              activeOpacity={0.7}
            >
              <Plus size={18} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          {/* Cost summary */}
          <View style={[styles.summary, { backgroundColor: colors.bgHighlight }]}>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>
                {side === "buy" ? "Premium / unit" : "Margin / unit"}
              </Text>
              <Text style={[styles.summaryValue, { color: colors.textPrimary }]}>
                ${perUnitCost.toFixed(2)}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>
                {side === "buy" ? "Total premium" : "Total margin"}
              </Text>
              <Text style={[styles.summaryValueLg, { color: accent }]}>
                ${totalCost.toFixed(2)}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Available</Text>
              <Text style={[styles.summaryValue, { color: colors.textSecondary }]}>
                ${balance.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </Text>
            </View>
          </View>

          {!!feedback && (
            <Text style={[styles.feedback, { color: colors.red }]}>{feedback}</Text>
          )}

          {/* Submit */}
          <TouchableOpacity
            style={[
              styles.submitBtn,
              { backgroundColor: insufficient ? colors.textMuted : accent },
            ]}
            onPress={handleSubmit}
            disabled={insufficient}
            activeOpacity={0.85}
          >
            <Text style={[styles.submitText, { color: colors.textInverse }]}>
              {insufficient
                ? "Insufficient Balance"
                : `${side === "buy" ? "Buy" : "Sell"} ${orderKind === "market" ? "Now" : "— Place Order"}`}
            </Text>
          </TouchableOpacity>

          <View style={[styles.accentStrip, { backgroundColor: accentLight }]} />
        </Pressable>
      </Pressable>
    </Modal>
  );
});

export default OrderModal;

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: Platform.OS === "ios" ? 36 : 24,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  typeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  typeBadgeText: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  headerSub: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 1,
  },
  closeIcon: {
    padding: 6,
  },
  quoteRow: {
    flexDirection: "row",
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 12,
    marginBottom: 18,
  },
  quoteItem: {
    flex: 1,
    alignItems: "center",
  },
  quoteLabel: {
    fontSize: 10,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 3,
  },
  quoteValue: {
    fontSize: 15,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  segment: {
    flexDirection: "row",
    borderRadius: 14,
    padding: 4,
    marginBottom: 18,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: 11,
  },
  segmentText: {
    fontSize: 15,
    fontWeight: "700",
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  kindRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 18,
  },
  kindBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
  },
  kindText: {
    fontSize: 13,
    fontWeight: "700",
  },
  field: {
    marginBottom: 18,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontWeight: "700",
  },
  qtyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 18,
  },
  qtyBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 12,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "800",
  },
  summary: {
    borderRadius: 14,
    padding: 14,
    gap: 8,
    marginBottom: 14,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryLabel: {
    fontSize: 13,
    fontWeight: "500",
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  summaryValueLg: {
    fontSize: 17,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  feedback: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 10,
    textAlign: "center",
  },
  submitBtn: {
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
  },
  submitText: {
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  accentStrip: {
    height: 4,
    width: 48,
    borderRadius: 2,
    alignSelf: "center",
    marginTop: 14,
  },
});
