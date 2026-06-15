import { useState, useCallback, memo } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Alert,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import {
  User,
  Mail,
  Shield,
  ChevronRight,
  LogOut,
  Award,
  Clock,
  Crown,
  Bell,
  Globe,
  Sun,
  Moon,
  Info,
  Database,
  CreditCard,
  CircleHelp,
} from "lucide-react-native";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { useTheme } from "@/hooks/useTheme";
import type { ColorPalette } from "@/constants/colors";

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const { subscription, isSubscribed, isTrialing, daysLeftInTrial, subscribe, cancelSubscription, isLoading: subLoading } = useSubscription();
  const { colors, mode, toggleTheme } = useTheme();
  const router = useRouter();

  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const handleSignOut = useCallback(() => {
    Alert.alert(
      "Sign Out",
      "Are you sure you want to sign out?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Sign Out", style: "destructive", onPress: signOut },
      ],
    );
  }, [signOut]);

  const handleSubscribe = useCallback(async (plan: "monthly" | "yearly") => {
    await subscribe(plan);
  }, [subscribe]);

  const handleCancelSubscription = useCallback(() => {
    Alert.alert(
      "Cancel Subscription",
      "Are you sure you want to cancel your subscription?",
      [
        { text: "Keep Plan", style: "cancel" },
        { text: "Cancel", style: "destructive", onPress: cancelSubscription },
      ],
    );
  }, [cancelSubscription]);

  const toggleNotifications = useCallback((v: boolean) => setNotificationsEnabled(v), []);
  const toggleAutoRefresh = useCallback((v: boolean) => setAutoRefresh(v), []);

  if (!user) {
    return (
      <View style={[styles.notLoggedIn, { backgroundColor: colors.bg }]}>
        <User size={48} color={colors.textMuted} />
        <Text style={[styles.notLoggedInTitle, { color: colors.textPrimary }]}>Not Signed In</Text>
        <Text style={[styles.notLoggedInText, { color: colors.textSecondary }]}>
          Sign in to access your profile, saved signals, and trading preferences.
        </Text>
      </View>
    );
  }

  const tierLabel = isTrialing
    ? `Free Trial (${daysLeftInTrial}d left)`
    : isSubscribed
      ? `${subscription.tier === "monthly" ? "Monthly Pro" : "Yearly Pro"}`
      : "Free Tier";

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Profile Header */}
      <View style={[styles.profileHeader, { backgroundColor: colors.bgSurface, borderBottomColor: colors.borderLight }]}>
        <View style={[styles.avatarLarge, { backgroundColor: colors.blueLight, borderColor: colors.primary + "20" }]}>
          <Text style={[styles.avatarLargeText, { color: colors.primary }]}>
            {user.profileName.charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text style={[styles.displayName, { color: colors.textPrimary }]}>{user.profileName}</Text>
        <Text style={[styles.emailText, { color: colors.textSecondary }]}>@{user.username}</Text>
        <View style={styles.badgeRow}>
          <View style={[styles.badge, { backgroundColor: colors.bgHighlight, borderColor: colors.borderLight }]}>
            <Award size={12} color={colors.gold} />
            <Text style={[styles.badgeText, { color: colors.textSecondary }]}>
              {isSubscribed ? "Pro Trader" : "Trader"}
            </Text>
          </View>
          <View style={[styles.badge, { backgroundColor: colors.bgHighlight, borderColor: colors.borderLight }]}>
            <Clock size={12} color={colors.primary} />
            <Text style={[styles.badgeText, { color: colors.textSecondary }]}>Member</Text>
          </View>
        </View>
      </View>

      {/* Appearance */}
      <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Appearance</Text>
      <View style={[styles.menuCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
        <View style={styles.toggleRow}>
          {mode === "dark" ? (
            <Moon size={18} color={colors.textSecondary} />
          ) : (
            <Sun size={18} color={colors.gold} />
          )}
          <View style={styles.toggleContent}>
            <Text style={[styles.toggleLabel, { color: colors.textPrimary }]}>
              {mode === "dark" ? "Dark Mode" : "Light Mode"}
            </Text>
            <Text style={[styles.toggleDescription, { color: colors.textMuted }]}>
              Switch between light and dark appearance
            </Text>
          </View>
          <Switch
            value={mode === "dark"}
            onValueChange={toggleTheme}
            trackColor={{ false: colors.bgHighlight, true: colors.primary + "30" }}
            thumbColor={mode === "dark" ? colors.primary : colors.textMuted}
          />
        </View>
      </View>

      {/* Account Info */}
      <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Account</Text>
      <View style={[styles.menuCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
        <MenuItemMemo icon={<Mail size={18} color={colors.textSecondary} />} label="Email" value={user.email} colors={colors} />
        <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />
        <MenuItemMemo icon={<Shield size={18} color={colors.textSecondary} />} label="User ID" value={user.username} colors={colors} />
      </View>

      {/* Subscription Section */}
      <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Subscription</Text>
      <View style={[styles.menuCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
        <View style={styles.subscriptionStatus}>
          <Crown size={20} color={isSubscribed || isTrialing ? colors.gold : colors.textMuted} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.subscriptionLabel, { color: colors.textPrimary }]}>{tierLabel}</Text>
            <Text style={[styles.subscriptionValue, { color: colors.textSecondary }]}>
              {isTrialing
                ? "Full Pro access — no charges yet"
                : isSubscribed
                  ? `Active — renews ${subscription.tier === "monthly" ? "monthly" : "yearly"}`
                  : "Unlock premium signals and real-time data"}
            </Text>
          </View>
        </View>

        {!isSubscribed && !isTrialing && (
          <>
            <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />
            {/* Free Trial Button */}
            {/* Plan Buttons */}
            {!isSubscribed && (
              <View style={styles.planButtonRow}>
                <TouchableOpacity
                  style={[styles.planButtonSmall, { backgroundColor: colors.bgHighlight, borderColor: colors.borderLight }]}
                  onPress={() => handleSubscribe("monthly")}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.planButtonPrice, { color: colors.textPrimary }]}>$20</Text>
                  <Text style={[styles.planButtonPeriod, { color: colors.textMuted }]}>/month</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.planButtonSmall, { backgroundColor: colors.goldLight, borderColor: colors.gold }]}
                  onPress={() => handleSubscribe("yearly")}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.planButtonPrice, { color: colors.textPrimary }]}>$200</Text>
                  <Text style={[styles.planButtonPeriod, { color: colors.textMuted }]}>/year</Text>
                  <View style={[styles.saveBadge, { backgroundColor: colors.gold }]}>
                    <Text style={styles.saveBadgeText}>Save $40</Text>
                  </View>
                </TouchableOpacity>
              </View>
            )}
          </>
        )}

        {(isSubscribed || isTrialing) && (
          <>
            <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />
            <TouchableOpacity
              style={[styles.cancelButton, { backgroundColor: colors.redLight, borderColor: colors.red + "20" }]}
              onPress={handleCancelSubscription}
              activeOpacity={0.7}
            >
              <CreditCard size={16} color={colors.red} />
              <Text style={[styles.cancelButtonText, { color: colors.red }]}>Cancel Subscription</Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* Settings Section */}
      <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Settings</Text>
      <View style={[styles.menuCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
        <ToggleItemMemo
          icon={<Bell size={18} color={colors.textSecondary} />}
          label="Push Notifications"
          description="Signal alerts and price movements"
          value={notificationsEnabled}
          onToggle={toggleNotifications}
          colors={colors}
        />
        <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />
        <ToggleItemMemo
          icon={<Globe size={18} color={colors.textSecondary} />}
          label="Auto-Refresh Data"
          description="Update market data every 30 seconds"
          value={autoRefresh}
          onToggle={toggleAutoRefresh}
          colors={colors}
        />
      </View>

      {/* About Section */}
      <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>About</Text>
      <View style={[styles.menuCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
        <InfoRowMemo label="Version" value="2.0.0" colors={colors} />
        <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />
        <LinkItemMemo
          icon={<Info size={18} color={colors.textSecondary} />}
          label="Privacy Policy"
          onPress={() => Alert.alert("Privacy", "Privacy policy would open here.")}
          colors={colors}
        />
        <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />
        <LinkItemMemo
          icon={<CircleHelp size={18} color={colors.textSecondary} />}
          label="Help & Support"
          onPress={() => Alert.alert("Support", "Help center would open here.")}
          colors={colors}
        />
      </View>

      {/* Disclaimer */}
      <View style={[styles.disclaimer, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
        <Database size={16} color={colors.textMuted} />
        <Text style={[styles.disclaimerText, { color: colors.textMuted }]}>
          Trading Pulse provides trading signals for informational purposes only. This is not financial advice.
          Cryptocurrency options trading involves substantial risk of loss and is not suitable for all investors.
          Data sourced from Binance and Deribit APIs.
        </Text>
      </View>

      {/* Danger Zone */}
      <Text style={[styles.sectionTitle, { color: colors.red }]}>Danger Zone</Text>
      <TouchableOpacity
        style={[styles.signOutButton, { backgroundColor: colors.redLight, borderColor: colors.red + "20" }]}
        onPress={handleSignOut}
        activeOpacity={0.7}
      >
        <LogOut size={18} color={colors.red} />
        <Text style={[styles.signOutText, { color: colors.red }]}>Sign Out</Text>
        <ChevronRight size={16} color={colors.red} style={{ marginLeft: "auto" }} />
      </TouchableOpacity>

      <View style={styles.bottomSpacer} />
    </ScrollView>
  );
}

// ─── Memoized sub-components ─────────────────────────────────────

const MenuItem = memo(function MenuItem({
  icon,
  label,
  value,
  colors: _colors,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  colors: ColorPalette;
}) {
  return (
    <View style={styles.menuItem}>
      {icon}
      <View style={styles.menuItemContent}>
        <Text style={[styles.menuLabel, { color: _colors.textPrimary }]}>{label}</Text>
        <Text style={[styles.menuValue, { color: _colors.textSecondary }]}>{value}</Text>
      </View>
    </View>
  );
});
const MenuItemMemo = MenuItem;

const ToggleItem = memo(function ToggleItem({
  icon,
  label,
  description,
  value,
  onToggle,
  colors: _colors,
}: {
  icon: React.ReactNode;
  label: string;
  description: string;
  value: boolean;
  onToggle: (v: boolean) => void;
  colors: ColorPalette;
}) {
  return (
    <View style={styles.toggleRow}>
      {icon}
      <View style={styles.toggleContent}>
        <Text style={[styles.toggleLabel, { color: _colors.textPrimary }]}>{label}</Text>
        <Text style={[styles.toggleDescription, { color: _colors.textMuted }]}>{description}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{ false: _colors.bgHighlight, true: _colors.primary + "30" }}
        thumbColor={value ? _colors.primary : _colors.textMuted}
      />
    </View>
  );
});
const ToggleItemMemo = ToggleItem;

const LinkItem = memo(function LinkItem({
  icon,
  label,
  onPress,
  colors: _colors,
}: {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  colors: ColorPalette;
}) {
  return (
    <TouchableOpacity style={styles.linkRow} onPress={onPress} activeOpacity={0.7}>
      {icon}
      <Text style={[styles.linkLabel, { color: _colors.textPrimary }]}>{label}</Text>
      <ChevronRight size={16} color={_colors.textMuted} style={{ marginLeft: "auto" }} />
    </TouchableOpacity>
  );
});
const LinkItemMemo = LinkItem;

const InfoRow = memo(function InfoRow({
  label,
  value,
  colors: _colors,
}: {
  label: string;
  value: string;
  colors: ColorPalette;
}) {
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, { color: _colors.textPrimary }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: _colors.textSecondary }]}>{value}</Text>
    </View>
  );
});
const InfoRowMemo = InfoRow;

// ─── Styles ──────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingBottom: 40,
  },
  notLoggedIn: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
    gap: 12,
  },
  notLoggedInTitle: {
    fontSize: 20,
    fontWeight: "700",
  },
  notLoggedInText: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
  },
  profileHeader: {
    alignItems: "center",
    paddingVertical: 36,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
  },
  avatarLarge: {
    width: 88,
    height: 88,
    borderRadius: 44,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
    borderWidth: 3,
  },
  avatarLargeText: {
    fontSize: 36,
    fontWeight: "700",
  },
  displayName: {
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 4,
    letterSpacing: -0.3,
  },
  emailText: {
    fontSize: 14,
    marginBottom: 12,
  },
  badgeRow: {
    flexDirection: "row",
    gap: 8,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: 24,
    marginBottom: 10,
    paddingHorizontal: 16,
  },
  menuCard: {
    marginHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 4,
      },
      android: { elevation: 1 },
    }),
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 4,
  },
  menuItemContent: {
    flex: 1,
  },
  menuLabel: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 2,
  },
  menuValue: {
    fontSize: 13,
  },
  divider: {
    height: 1,
    marginVertical: 12,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  toggleContent: {
    flex: 1,
  },
  toggleLabel: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 2,
  },
  toggleDescription: {
    fontSize: 12,
    lineHeight: 16,
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 4,
  },
  linkLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  infoLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "500",
  },
  subscriptionStatus: {
    flexDirection: "row",
    alignItems: "center",
  },
  subscriptionLabel: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 2,
  },
  subscriptionValue: {
    fontSize: 12,
    lineHeight: 16,
  },
  trialButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  trialButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  planButtonRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  planButtonSmall: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    position: "relative",
  },
  planButtonPrice: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  planButtonPeriod: {
    fontSize: 11,
    marginTop: 2,
    fontWeight: "500",
  },
  saveBadge: {
    position: "absolute",
    top: -8,
    right: -4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  saveBadgeText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  cancelButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: "600",
  },
  signOutButton: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 14,
    gap: 10,
    borderWidth: 1,
  },
  signOutText: {
    fontSize: 15,
    fontWeight: "600",
  },
  disclaimer: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginTop: 24,
    padding: 16,
    borderRadius: 12,
    gap: 10,
    borderWidth: 1,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
  bottomSpacer: {
    height: 32,
  },
});
