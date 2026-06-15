import {
  useState,
  useEffect,
  useCallback,
  useMemo,
  createContext,
  useContext,
  type ReactNode,
} from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import type { Database } from "@/src/integrations/supabase/types";

// ─── Types ───────────────────────────────────────────────────────

export type OptionType = "call" | "put";
export type Currency = "BTC" | "ETH";
export type OrderSide = "buy" | "sell";
export type OrderKind = "market" | "limit" | "stop";

type PositionRow = Database["public"]["Tables"]["paper_positions"]["Row"];
type OrderRow = Database["public"]["Tables"]["paper_orders"]["Row"];
type TradeRow = Database["public"]["Tables"]["paper_trades"]["Row"];

export interface PaperPosition {
  id: string;
  currency: Currency;
  instrumentName: string;
  strike: number;
  optionType: OptionType;
  side: OrderSide;
  expiryTimestamp: number;
  expiryLabel: string;
  entryPrice: number;
  quantity: number;
  openedAt: number;
  currentMarkPrice?: number;
}

export interface PendingOrder {
  id: string;
  currency: Currency;
  instrumentName: string;
  strike: number;
  optionType: OptionType;
  side: OrderSide;
  orderKind: OrderKind;
  triggerPrice: number;
  expiryTimestamp: number;
  expiryLabel: string;
  quantity: number;
  createdAt: number;
}

export interface PaperTrade {
  id: string;
  instrumentName: string;
  currency: Currency;
  strike: number;
  optionType: OptionType;
  side: OrderSide;
  expiryLabel: string;
  price: number;
  quantity: number;
  action: "buy" | "sell";
  timestamp: number;
}

export interface PlaceOrderParams {
  currency: Currency;
  instrumentName: string;
  strike: number;
  optionType: OptionType;
  side: OrderSide;
  orderKind: OrderKind;
  expiryTimestamp: number;
  expiryLabel: string;
  price: number;
  triggerPrice?: number;
  quantity: number;
}

interface PaperTradingState {
  balance: number;
  positions: PaperPosition[];
  pendingOrders: PendingOrder[];
  tradeHistory: PaperTrade[];
}

interface PaperTradingContextType {
  balance: number;
  positions: PaperPosition[];
  pendingOrders: PendingOrder[];
  tradeHistory: PaperTrade[];
  placeOrder: (params: PlaceOrderParams) => { ok: boolean; message: string };
  closePosition: (positionId: string) => void;
  cancelOrder: (orderId: string) => void;
  updateMarkPrices: (markPrices: Map<string, number>) => void;
  portfolioValue: number;
  totalPnl: number;
  resetPortfolio: () => void;
}

const INITIAL_BALANCE = 100_000;

const PaperTradingContext = createContext<PaperTradingContextType | null>(null);

function generateId(): string {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function mapPositionRow(row: PositionRow): PaperPosition {
  return {
    id: row.id,
    currency: row.currency as Currency,
    instrumentName: row.instrument_name,
    strike: Number(row.strike),
    optionType: row.option_type as OptionType,
    side: row.side as OrderSide,
    expiryTimestamp: row.expiry_timestamp,
    expiryLabel: row.expiry_label,
    entryPrice: Number(row.entry_price),
    quantity: Number(row.quantity),
    openedAt: row.opened_at,
    currentMarkPrice: row.current_mark_price ? Number(row.current_mark_price) : undefined,
  };
}

function mapOrderRow(row: OrderRow): PendingOrder {
  return {
    id: row.id,
    currency: row.currency as Currency,
    instrumentName: row.instrument_name,
    strike: Number(row.strike),
    optionType: row.option_type as OptionType,
    side: row.side as OrderSide,
    orderKind: row.order_kind as OrderKind,
    triggerPrice: Number(row.trigger_price),
    expiryTimestamp: row.expiry_timestamp,
    expiryLabel: row.expiry_label,
    quantity: Number(row.quantity),
    createdAt: new Date(row.created_at!).getTime(),
  };
}

function mapTradeRow(row: TradeRow): PaperTrade {
  return {
    id: row.id,
    instrumentName: row.instrument_name,
    currency: row.currency as Currency,
    strike: Number(row.strike),
    optionType: row.option_type as OptionType,
    side: row.side as OrderSide,
    expiryLabel: row.expiry_label,
    price: Number(row.price),
    quantity: Number(row.quantity),
    action: row.action as "buy" | "sell",
    timestamp: row.timestamp,
  };
}

/** Signed P&L for a position given a current price. */
export function positionPnl(pos: PaperPosition, currentPrice: number): number {
  const diff = currentPrice - pos.entryPrice;
  const signed = pos.side === "buy" ? diff : -diff;
  return signed * pos.quantity;
}

export function PaperTradingProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;

  const [state, setState] = useState<PaperTradingState>({
    balance: INITIAL_BALANCE,
    positions: [],
    pendingOrders: [],
    tradeHistory: [],
  });
  const [loaded, setLoaded] = useState(false);

  // Load persisted state from Supabase on mount (or when userId changes)
  useEffect(() => {
    if (!userId) {
      setLoaded(true);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        // Load balance
        const { data: portfolioRow } = await supabase
          .from("paper_portfolio")
          .select("balance")
          .eq("user_id", userId)
          .maybeSingle();

        let balance = INITIAL_BALANCE;

        if (portfolioRow) {
          balance = Number(portfolioRow.balance);
        } else {
          // First-time user — create portfolio row
          await supabase
            .from("paper_portfolio")
            .upsert({ user_id: userId, balance: INITIAL_BALANCE })
            .throwOnError();
        }

        // Load positions
        const { data: positionRows } = await supabase
          .from("paper_positions")
          .select("*")
          .eq("user_id", userId)
          .order("opened_at", { ascending: false });

        // Load pending orders
        const { data: orderRows } = await supabase
          .from("paper_orders")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false });

        // Load trade history (last 100)
        const { data: tradeRows } = await supabase
          .from("paper_trades")
          .select("*")
          .eq("user_id", userId)
          .order("timestamp", { ascending: false })
          .limit(100);

        if (cancelled) return;

        setState({
          balance,
          positions: (positionRows ?? []).map(mapPositionRow),
          pendingOrders: (orderRows ?? []).map(mapOrderRow),
          tradeHistory: (tradeRows ?? []).map(mapTradeRow),
        });
      } catch (err) {
        console.error("Failed to load paper trading state:", err);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  /** Update balance in DB. */
  const updateBalance = useCallback(
    async (newBalance: number) => {
      if (!userId) return;
      try {
        await supabase
          .from("paper_portfolio")
          .upsert({ user_id: userId, balance: newBalance, updated_at: new Date().toISOString() })
          .throwOnError();
      } catch (err) {
        console.error("Failed to update balance:", err);
      }
    },
    [userId],
  );

  const placeOrder = useCallback(
    (params: PlaceOrderParams): { ok: boolean; message: string } => {
      let result: { ok: boolean; message: string } = { ok: true, message: "" };

      if (!userId) {
        return { ok: false, message: "Sign in to place orders." };
      }

      setState((prev) => {
        const required = params.price * params.quantity;
        if (prev.balance < required) {
          result = { ok: false, message: "Insufficient balance to place this order." };
          return prev;
        }

        // Market orders fill instantly
        if (params.orderKind === "market") {
          const position: PaperPosition = {
            id: generateId(),
            currency: params.currency,
            instrumentName: params.instrumentName,
            strike: params.strike,
            optionType: params.optionType,
            side: params.side,
            expiryTimestamp: params.expiryTimestamp,
            expiryLabel: params.expiryLabel,
            entryPrice: params.price,
            quantity: params.quantity,
            openedAt: Date.now(),
            currentMarkPrice: params.price,
          };
          const trade: PaperTrade = {
            id: generateId(),
            instrumentName: params.instrumentName,
            currency: params.currency,
            strike: params.strike,
            optionType: params.optionType,
            side: params.side,
            expiryLabel: params.expiryLabel,
            price: params.price,
            quantity: params.quantity,
            action: params.side,
            timestamp: Date.now(),
          };
          const newBalance = prev.balance - required;

          // Persist to Supabase (fire-and-forget)
          supabase.from("paper_positions").insert({
            id: position.id,
            user_id: userId,
            currency: position.currency,
            instrument_name: position.instrumentName,
            strike: position.strike,
            option_type: position.optionType,
            side: position.side,
            expiry_timestamp: position.expiryTimestamp,
            expiry_label: position.expiryLabel,
            entry_price: position.entryPrice,
            quantity: position.quantity,
            opened_at: position.openedAt,
            current_mark_price: position.currentMarkPrice,
          }).then(({ error }) => { if (error) console.error("Insert position failed:", error); });

          supabase.from("paper_trades").insert({
            id: trade.id,
            user_id: userId,
            instrument_name: trade.instrumentName,
            currency: trade.currency,
            strike: trade.strike,
            option_type: trade.optionType,
            side: trade.side,
            expiry_label: trade.expiryLabel,
            price: trade.price,
            quantity: trade.quantity,
            action: trade.action,
            timestamp: trade.timestamp,
          }).then(({ error }) => { if (error) console.error("Insert trade failed:", error); });

          updateBalance(newBalance);

          result = { ok: true, message: "Market order filled instantly." };
          return {
            balance: newBalance,
            positions: [position, ...prev.positions],
            pendingOrders: prev.pendingOrders,
            tradeHistory: [trade, ...prev.tradeHistory.slice(0, 99)],
          };
        }

        // Limit / Stop orders are queued
        const order: PendingOrder = {
          id: generateId(),
          currency: params.currency,
          instrumentName: params.instrumentName,
          strike: params.strike,
          optionType: params.optionType,
          side: params.side,
          orderKind: params.orderKind,
          triggerPrice: params.triggerPrice ?? params.price,
          expiryTimestamp: params.expiryTimestamp,
          expiryLabel: params.expiryLabel,
          quantity: params.quantity,
          createdAt: Date.now(),
        };

        supabase.from("paper_orders").insert({
          id: order.id,
          user_id: userId,
          currency: order.currency,
          instrument_name: order.instrumentName,
          strike: order.strike,
          option_type: order.optionType,
          side: order.side,
          order_kind: order.orderKind,
          trigger_price: order.triggerPrice,
          expiry_timestamp: order.expiryTimestamp,
          expiry_label: order.expiryLabel,
          quantity: order.quantity,
        }).then(({ error }) => { if (error) console.error("Insert order failed:", error); });

        result = {
          ok: true,
          message:
            params.orderKind === "limit"
              ? "Limit order placed — fills when price reaches your limit."
              : "Stop order placed — triggers when price crosses your stop.",
        };
        return {
          ...prev,
          pendingOrders: [order, ...prev.pendingOrders],
        };
      });

      return result;
    },
    [userId, updateBalance],
  );

  const closePosition = useCallback(
    (positionId: string) => {
      if (!userId) return;

      setState((prev) => {
        const pos = prev.positions.find((p) => p.id === positionId);
        if (!pos) return prev;

        const exitPrice = pos.currentMarkPrice ?? pos.entryPrice;
        const pnl = positionPnl(pos, exitPrice);
        const released = pos.entryPrice * pos.quantity + pnl;
        const newBalance = prev.balance + released;

        const trade: PaperTrade = {
          id: generateId(),
          instrumentName: pos.instrumentName,
          currency: pos.currency,
          strike: pos.strike,
          optionType: pos.optionType,
          side: pos.side,
          expiryLabel: pos.expiryLabel,
          price: exitPrice,
          quantity: pos.quantity,
          action: pos.side === "buy" ? "sell" : "buy",
          timestamp: Date.now(),
        };

        // Persist
        supabase.from("paper_positions").delete().eq("id", positionId).then(
          ({ error }) => { if (error) console.error("Delete position failed:", error); },
        );
        supabase.from("paper_trades").insert({
          id: trade.id,
          user_id: userId,
          instrument_name: trade.instrumentName,
          currency: trade.currency,
          strike: trade.strike,
          option_type: trade.optionType,
          side: trade.side,
          expiry_label: trade.expiryLabel,
          price: trade.price,
          quantity: trade.quantity,
          action: trade.action,
          timestamp: trade.timestamp,
        }).then(
          ({ error }) => { if (error) console.error("Insert trade failed:", error); },
        );
        updateBalance(newBalance);

        return {
          ...prev,
          balance: newBalance,
          positions: prev.positions.filter((p) => p.id !== positionId),
          tradeHistory: [trade, ...prev.tradeHistory.slice(0, 99)],
        };
      });
    },
    [userId, updateBalance],
  );

  const cancelOrder = useCallback(
    (orderId: string) => {
      if (!userId) return;

      setState((prev) => ({
        ...prev,
        pendingOrders: prev.pendingOrders.filter((o) => o.id !== orderId),
      }));

      supabase.from("paper_orders").delete().eq("id", orderId).then(
        ({ error }) => { if (error) console.error("Delete order failed:", error); },
      );
    },
    [userId],
  );

  const updateMarkPrices = useCallback(
    (markPrices: Map<string, number>) => {
      if (!userId) return;

      setState((prev) => {
        let changed = false;

        // 1) Refresh open position marks
        const updatedPositions = prev.positions.map((p) => {
          const mark = markPrices.get(p.instrumentName);
          if (mark !== undefined && mark !== p.currentMarkPrice) {
            changed = true;
            // Persist mark update
            supabase.from("paper_positions")
              .update({ current_mark_price: mark })
              .eq("id", p.id)
              .then(({ error }) => { if (error) console.error("Update mark failed:", error); });
            return { ...p, currentMarkPrice: mark };
          }
          return p;
        });

        // 2) Evaluate pending orders for fills
        const stillPending: PendingOrder[] = [];
        const newPositions: PaperPosition[] = [];
        const newTrades: PaperTrade[] = [];
        let balance = prev.balance;

        for (const order of prev.pendingOrders) {
          const mark = markPrices.get(order.instrumentName);
          if (mark === undefined) {
            stillPending.push(order);
            continue;
          }

          let triggered = false;
          if (order.orderKind === "limit") {
            triggered =
              order.side === "buy" ? mark <= order.triggerPrice : mark >= order.triggerPrice;
          } else {
            triggered =
              order.side === "buy" ? mark >= order.triggerPrice : mark <= order.triggerPrice;
          }

          if (!triggered) {
            stillPending.push(order);
            continue;
          }

          const fillPrice = mark;
          const required = fillPrice * order.quantity;
          if (balance < required) {
            stillPending.push(order);
            continue;
          }

          balance -= required;
          changed = true;

          const position: PaperPosition = {
            id: generateId(),
            currency: order.currency,
            instrumentName: order.instrumentName,
            strike: order.strike,
            optionType: order.optionType,
            side: order.side,
            expiryTimestamp: order.expiryTimestamp,
            expiryLabel: order.expiryLabel,
            entryPrice: fillPrice,
            quantity: order.quantity,
            openedAt: Date.now(),
            currentMarkPrice: fillPrice,
          };

          const trade: PaperTrade = {
            id: generateId(),
            instrumentName: order.instrumentName,
            currency: order.currency,
            strike: order.strike,
            optionType: order.optionType,
            side: order.side,
            expiryLabel: order.expiryLabel,
            price: fillPrice,
            quantity: order.quantity,
            action: order.side,
            timestamp: Date.now(),
          };

          // Persist new position and trade, delete filled order
          supabase.from("paper_positions").insert({
            id: position.id,
            user_id: userId,
            currency: position.currency,
            instrument_name: position.instrumentName,
            strike: position.strike,
            option_type: position.optionType,
            side: position.side,
            expiry_timestamp: position.expiryTimestamp,
            expiry_label: position.expiryLabel,
            entry_price: position.entryPrice,
            quantity: position.quantity,
            opened_at: position.openedAt,
            current_mark_price: position.currentMarkPrice,
          }).then(({ error }) => { if (error) console.error("Insert position failed:", error); });

          supabase.from("paper_trades").insert({
            id: trade.id,
            user_id: userId,
            instrument_name: trade.instrumentName,
            currency: trade.currency,
            strike: trade.strike,
            option_type: trade.optionType,
            side: trade.side,
            expiry_label: trade.expiryLabel,
            price: trade.price,
            quantity: trade.quantity,
            action: trade.action,
            timestamp: trade.timestamp,
          }).then(({ error }) => { if (error) console.error("Insert trade failed:", error); });

          supabase.from("paper_orders").delete().eq("id", order.id).then(
            ({ error }) => { if (error) console.error("Delete order failed:", error); },
          );

          newPositions.push(position);
          newTrades.push(trade);
        }

        if (!changed) return prev;

        if (newTrades.length > 0) {
          updateBalance(balance);
        }

        return {
          balance,
          positions: [...newPositions, ...updatedPositions],
          pendingOrders: stillPending,
          tradeHistory: [...newTrades, ...prev.tradeHistory].slice(0, 99),
        };
      });
    },
    [userId, updateBalance],
  );

  const portfolioValue = useMemo(
    () =>
      state.positions.reduce(
        (sum, p) => sum + (p.currentMarkPrice ?? p.entryPrice) * p.quantity,
        0,
      ),
    [state.positions],
  );

  const totalPnl = useMemo(
    () =>
      state.positions.reduce(
        (sum, p) => sum + positionPnl(p, p.currentMarkPrice ?? p.entryPrice),
        0,
      ),
    [state.positions],
  );

  const resetPortfolio = useCallback(() => {
    if (!userId) return;

    const fresh: PaperTradingState = {
      balance: INITIAL_BALANCE,
      positions: [],
      pendingOrders: [],
      tradeHistory: [],
    };
    setState(fresh);

    // Clear all data in DB
    supabase.from("paper_positions").delete().eq("user_id", userId).then(
      ({ error }) => { if (error) console.error("Reset positions failed:", error); },
    );
    supabase.from("paper_orders").delete().eq("user_id", userId).then(
      ({ error }) => { if (error) console.error("Reset orders failed:", error); },
    );
    supabase.from("paper_trades").delete().eq("user_id", userId).then(
      ({ error }) => { if (error) console.error("Reset trades failed:", error); },
    );
    updateBalance(INITIAL_BALANCE);
  }, [userId, updateBalance]);

  if (!userId && !loaded) return null;

  return (
    <PaperTradingContext.Provider
      value={{
        balance: state.balance,
        positions: state.positions,
        pendingOrders: state.pendingOrders,
        tradeHistory: state.tradeHistory,
        placeOrder,
        closePosition,
        cancelOrder,
        updateMarkPrices,
        portfolioValue,
        totalPnl,
        resetPortfolio,
      }}
    >
      {children}
    </PaperTradingContext.Provider>
  );
}

export function usePaperTrading() {
  const ctx = useContext(PaperTradingContext);
  if (!ctx)
    throw new Error("usePaperTrading must be used within PaperTradingProvider");
  return ctx;
}
