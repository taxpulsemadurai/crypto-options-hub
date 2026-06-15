import { useState, useEffect, createContext, useContext, useCallback, type ReactNode } from "react";
import * as SecureStore from "expo-secure-store";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

// ─── Subscription Types ───────────────────────────────────────────

export type PlanTier = "free_trial" | "monthly" | "yearly" | "expired";

export interface SubscriptionState {
  tier: PlanTier;
  expiresAt: string | null;
  isTrialing: boolean;
}

const SESSION_KEY = "user_session_id";

// ─── Context ──────────────────────────────────────────────────────

interface SubscriptionContextType {
  subscription: SubscriptionState;
  isLoading: boolean;
  subscribe: (plan: "monthly" | "yearly") => Promise<void>;
  cancelSubscription: () => Promise<void>;
  isSubscribed: boolean;
  isTrialing: boolean;
  daysLeftInTrial: number;
}

const SubscriptionContext = createContext<SubscriptionContextType | null>(null);

function getDefaultState(): SubscriptionState {
  return { tier: "expired", expiresAt: null, isTrialing: false };
}

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [subscription, setSubscription] = useState<SubscriptionState>(getDefaultState());
  const [isLoading, setIsLoading] = useState(true);

  // Sync subscription state from the user object (which comes from Supabase)
  useEffect(() => {
    if (!user) {
      setSubscription(getDefaultState());
      setIsLoading(false);
      return;
    }

    const tier = user.subscriptionStatus as PlanTier;
    const isTrialing = tier === "free_trial";
    const expiresAt = user.trialExpiresAt ?? null;

    // If free_trial but trial expired, treat as expired
    if (isTrialing && expiresAt && new Date(expiresAt).getTime() < Date.now()) {
      setSubscription({ tier: "expired", expiresAt: null, isTrialing: false });
    } else {
      setSubscription({ tier, expiresAt, isTrialing });
    }
    setIsLoading(false);
  }, [user]);

  const subscribe = useCallback(async (plan: "monthly" | "yearly") => {
    if (!user) return;

    const now = Date.now();
    const durationMs = plan === "monthly" ? 30 * 24 * 60 * 60 * 1000 : 365 * 24 * 60 * 60 * 1000;
    const expiresAt = new Date(now + durationMs).toISOString();

    // Update Supabase
    await supabase
      .from("users")
      .update({
        subscription_status: plan,
        trial_expires_at: null,
      })
      .eq("id", user.id);

    const newState: SubscriptionState = {
      tier: plan,
      expiresAt,
      isTrialing: false,
    };
    setSubscription(newState);
  }, [user]);

  const cancelSubscription = useCallback(async () => {
    if (!user) return;

    await supabase
      .from("users")
      .update({
        subscription_status: "expired",
        trial_expires_at: null,
      })
      .eq("id", user.id);

    setSubscription(getDefaultState());
  }, [user]);

  const isSubscribed = subscription.tier === "monthly" || subscription.tier === "yearly";
  const isTrialing = subscription.isTrialing;

  const daysLeftInTrial = (() => {
    if (!subscription.isTrialing || !subscription.expiresAt) return 0;
    const remaining = new Date(subscription.expiresAt).getTime() - Date.now();
    return Math.max(0, Math.ceil(remaining / (24 * 60 * 60 * 1000)));
  })();

  return (
    <SubscriptionContext.Provider
      value={{
        subscription,
        isLoading,
        subscribe,
        cancelSubscription,
        isSubscribed,
        isTrialing,
        daysLeftInTrial,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription() {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) throw new Error("useSubscription must be used within SubscriptionProvider");
  return ctx;
}
