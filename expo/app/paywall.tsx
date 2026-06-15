import { View, Text, StyleSheet, TouchableOpacity, Platform } from "react-native";
import { useRouter } from "expo-router";
import { Crown, Check, Sparkles, TrendingUp, Zap, Lock } from "lucide-react-native";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import colors from "@/constants/colors";

export default function PaywallScreen() {
  const { user } = useAuth();
  const { subscribe, isSubscribed, isTrialing } = useSubscription();
  const router = useRouter();

  // If somehow already subscribed, go to dashboard
  if (isSubscribed || isTrialing) {
    router.replace("/(tabs)/dashboard");
    return null;
  }

  const handleSubscribe = async (plan: "monthly" | "yearly") => {
    await subscribe(plan);
  };

  return (
    <View style={styles.container}>
      {/* Top gradient area */}
      <View style={styles.heroArea}>
        <View style={styles.iconCircle}>
          <Crown size={28} color={colors.gold} />
        </View>
        <Text style={styles.heroTitle}>Your Free Trial{'\n'}Has Expired</Text>
        <Text style={styles.heroSubtitle}>
          {user ? `@${user.username}` : "You"} — upgrade to keep trading with premium signals and real-time data.
        </Text>
      </View>

      {/* Feature list */}
      <View style={styles.featureList}>
        <FeatureItem icon={<TrendingUp size={18} color={colors.green} />} label="Real-time crypto options data" />
        <FeatureItem icon={<Zap size={18} color={colors.gold} />} label="Live trading signals & analysis" />
        <FeatureItem icon={<Sparkles size={18} color={colors.accent} />} label="Paper trading with $100K virtual" />
        <FeatureItem icon={<Lock size={18} color={colors.primary} />} label="Advanced options chain tools" />
      </View>

      {/* Plans */}
      <View style={styles.plansSection}>
        <TouchableOpacity
          style={[styles.planCard, styles.monthlyPlan]}
          onPress={() => handleSubscribe("monthly")}
          activeOpacity={0.85}
        >
          <Text style={styles.planName}>Monthly Pro</Text>
          <View style={styles.planPriceRow}>
            <Text style={styles.planPrice}>$20</Text>
            <Text style={styles.planPeriod}>/month</Text>
          </View>
          <Text style={styles.planDescription}>Full access, cancel anytime</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.planCard, styles.yearlyPlan]}
          onPress={() => handleSubscribe("yearly")}
          activeOpacity={0.85}
        >
          <View style={styles.saveBadge}>
            <Text style={styles.saveBadgeText}>BEST VALUE</Text>
          </View>
          <Text style={styles.planName}>Yearly Pro</Text>
          <View style={styles.planPriceRow}>
            <Text style={styles.planPrice}>$200</Text>
            <Text style={styles.planPeriod}>/year</Text>
          </View>
          <Text style={styles.planDescription}>Save $40 — just $16.67/month</Text>
          <View style={styles.savingsRow}>
            <Check size={12} color={colors.green} />
            <Text style={styles.savingsText}>Save $40 vs monthly</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Footer */}
      <TouchableOpacity style={styles.signOutLink} onPress={() => useAuth().signOut()}>
        <Text style={styles.signOutText}>Sign out</Text>
      </TouchableOpacity>

      <Text style={styles.guaranteeText}>
        30-day money-back guarantee. Cancel anytime.
      </Text>
    </View>
  );
}

function FeatureItem({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <View style={styles.featureItem}>
      <View style={styles.featureIconBox}>
        {icon}
      </View>
      <Text style={styles.featureLabel}>{label}</Text>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: 24,
    paddingTop: 60,
  },

  // Hero
  heroArea: {
    alignItems: "center",
    marginBottom: 32,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.goldLight,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
    borderWidth: 2,
    borderColor: colors.gold + "30",
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: colors.textPrimary,
    textAlign: "center",
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  heroSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: 16,
  },

  // Features
  featureList: {
    gap: 12,
    marginBottom: 32,
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: colors.bgSurface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  featureIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.bgHighlight,
    justifyContent: "center",
    alignItems: "center",
  },
  featureLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.textPrimary,
  },

  // Plans
  plansSection: {
    gap: 12,
    marginBottom: 24,
  },
  planCard: {
    borderRadius: 18,
    padding: 20,
    borderWidth: 2,
    position: "relative",
  },
  monthlyPlan: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.border,
  },
  yearlyPlan: {
    backgroundColor: colors.goldLight,
    borderColor: colors.gold,
  },
  planName: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.textPrimary,
    marginBottom: 8,
  },
  planPriceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 2,
    marginBottom: 4,
  },
  planPrice: {
    fontSize: 34,
    fontWeight: "800",
    color: colors.textPrimary,
    letterSpacing: -1,
  },
  planPeriod: {
    fontSize: 15,
    color: colors.textSecondary,
    fontWeight: "500",
  },
  planDescription: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  saveBadge: {
    position: "absolute",
    top: -1,
    right: -1,
    backgroundColor: colors.gold,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderTopRightRadius: 16,
    borderBottomLeftRadius: 12,
  },
  saveBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: 1,
  },
  savingsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 8,
  },
  savingsText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.green,
  },

  // Footer
  signOutLink: {
    alignSelf: "center",
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  signOutText: {
    fontSize: 14,
    color: colors.textMuted,
    fontWeight: "500",
  },
  guaranteeText: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: "center",
    marginTop: 8,
  },
});
