import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Platform, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { TrendingUp, Shield, Zap, LogIn, UserPlus } from "lucide-react-native";
import { useAuth } from "@/hooks/useAuth";
import colors from "@/constants/colors";

export default function AuthLandingScreen() {
  const { user, isLoading, signOut } = useAuth();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWeb = Platform.OS === "web";
  const isDesktopWeb = isWeb && width >= 768;

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <View style={styles.loadingLogo}>
          <Text style={styles.loadingLogoText}>TP</Text>
        </View>
        <ActivityIndicator size="large" color={colors.primary} style={styles.loadingSpinner} />
        <Text style={styles.loadingText}>Loading your account...</Text>
      </View>
    );
  }

  if (user) {
    return (
      <View style={styles.signedInContainer}>
        <View style={[styles.signedInCard, isDesktopWeb && styles.signedInCardDesktop]}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>
              {user.profileName.charAt(0).toUpperCase()}
            </Text>
          </View>
          <Text style={styles.welcomeText}>Welcome back</Text>
          <Text style={styles.userName}>{user.profileName}</Text>
          <Text style={styles.userEmail}>@{user.username}</Text>
          <TouchableOpacity style={styles.signOutButton} onPress={signOut}>
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, isDesktopWeb && styles.containerDesktop]}>
      {isDesktopWeb ? (
        <View style={styles.desktopRow}>
          <HeroSection isDesktop />
          <ActionSection isDesktop onSignIn={() => router.push("/(auth)/sign-in")} onSignUp={() => router.push("/(auth)/sign-up")} />
        </View>
      ) : (
        <>
          <HeroSection />
          <ActionSection onSignIn={() => router.push("/(auth)/sign-in")} onSignUp={() => router.push("/(auth)/sign-up")} />
        </>
      )}
    </View>
  );
}

// ─── Hero section ─────────────────────────────────────────────

function HeroSection({ isDesktop = false }: { isDesktop?: boolean }) {
  return (
    <View style={[styles.heroSection, isDesktop && styles.heroSectionDesktop]}>
      <View style={styles.logoContainer}>
        <View style={styles.logoBox}>
          <TrendingUp size={36} color={colors.primary} strokeWidth={2.5} />
        </View>
      </View>
      <Text style={[styles.appName, isDesktop && styles.appNameDesktop]}>Trading Pulse</Text>
      <Text style={styles.tagline}>
        Professional Crypto Options{"\n"}Trading Signals
      </Text>
      <View style={styles.featuresRow}>
        <FeaturePill icon={<Zap size={12} color={colors.gold} />} label="Real-time Data" />
        <FeaturePill icon={<TrendingUp size={12} color={colors.green} />} label="Live Signals" />
        <FeaturePill icon={<Shield size={12} color={colors.primary} />} label="Secure" />
      </View>
    </View>
  );
}

// ─── Action section ───────────────────────────────────────────

function ActionSection({
  onSignIn,
  onSignUp,
  isDesktop = false,
}: {
  onSignIn: () => void;
  onSignUp: () => void;
  isDesktop?: boolean;
}) {
  return (
    <View style={[styles.actionSection, isDesktop && styles.actionSectionDesktop]}>
      <Text style={styles.actionTitle}>Get Started</Text>
      <Text style={styles.actionSubtitle}>
        Sign in to your account or create a new one to start paper trading crypto options.
      </Text>

      <TouchableOpacity
        style={[styles.primaryButton, styles.signInButton]}
        onPress={onSignIn}
        activeOpacity={0.85}
      >
        <LogIn size={20} color="#FFFFFF" />
        <Text style={styles.primaryButtonText}>Sign In</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.primaryButton, styles.signUpButton]}
        onPress={onSignUp}
        activeOpacity={0.85}
      >
        <UserPlus size={20} color={colors.primary} />
        <Text style={[styles.primaryButtonText, { color: colors.primary }]}>Create Account</Text>
      </TouchableOpacity>

      <Text style={styles.termsText}>
        By continuing, you agree to our Terms of Service and Privacy Policy
      </Text>
    </View>
  );
}

function FeaturePill({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <View style={styles.featurePill}>
      {icon}
      <Text style={styles.featurePillText}>{label}</Text>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  containerDesktop: {
    justifyContent: "center",
    alignItems: "center",
  },
  desktopRow: {
    flexDirection: "row",
    width: "100%",
    maxWidth: 960,
    minHeight: 560,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: colors.bgSurface,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 24,
      },
      android: { elevation: 8 },
      default: {
        boxShadow: "0 4px 24px rgba(0,0,0,0.1)",
      },
    }),
  },

  // Loading
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.bg,
    padding: 32,
  },
  loadingLogo: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: colors.primaryLight + "12",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.primary + "25",
    marginBottom: 16,
  },
  loadingLogoText: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.primary,
    letterSpacing: -1,
  },
  loadingSpinner: {
    marginBottom: 12,
  },
  loadingText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: "500",
  },

  // Signed-in state
  signedInContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    backgroundColor: colors.bg,
  },
  signedInCard: {
    alignItems: "center",
    backgroundColor: colors.bgSurface,
    borderRadius: 24,
    padding: 32,
    borderWidth: 1,
    borderColor: colors.border,
    width: "100%",
    maxWidth: 340,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 12,
      },
      android: { elevation: 3 },
      default: { boxShadow: "0 2px 12px rgba(0,0,0,0.06)" },
    }),
  },
  signedInCardDesktop: {
    maxWidth: 420,
    padding: 40,
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.blueLight,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
    borderWidth: 2,
    borderColor: colors.accent + "30",
  },
  avatarText: {
    fontSize: 28,
    fontWeight: "700",
    color: colors.primary,
  },
  welcomeText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: "500",
    marginBottom: 4,
  },
  userName: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.textPrimary,
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    color: colors.textMuted,
    marginBottom: 24,
  },
  signOutButton: {
    backgroundColor: colors.bgHighlight,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  signOutText: {
    color: colors.textSecondary,
    fontSize: 15,
    fontWeight: "600",
  },

  // Hero
  heroSection: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 60,
  },
  heroSectionDesktop: {
    flex: 1,
    paddingTop: 0,
    backgroundColor: colors.bg,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  logoContainer: {
    marginBottom: 20,
  },
  logoBox: {
    width: 80,
    height: 80,
    borderRadius: 22,
    backgroundColor: colors.primaryLight + "12",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.primary + "20",
    ...Platform.select({
      ios: {
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 16,
      },
      android: { elevation: 6 },
      default: { boxShadow: `0 4px 16px ${colors.primary}26` },
    }),
  },
  appName: {
    fontSize: 36,
    fontWeight: "800",
    color: colors.textPrimary,
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  appNameDesktop: {
    fontSize: 40,
  },
  tagline: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 24,
  },
  featuresRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
    justifyContent: "center",
  },
  featurePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: colors.bgHighlight,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  featurePillText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: "600",
  },

  // Action section
  actionSection: {
    paddingHorizontal: 24,
    paddingBottom: 48,
    gap: 12,
  },
  actionSectionDesktop: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 40,
    paddingBottom: 0,
    backgroundColor: colors.bgSurface,
  },
  actionTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  actionSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: 8,
  },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 16,
    gap: 10,
    minHeight: 52,
  },
  signInButton: {
    backgroundColor: colors.primary,
    ...Platform.select({
      ios: {
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
      android: { elevation: 4 },
      default: { boxShadow: `0 4px 12px ${colors.primary}40` },
    }),
  },
  signUpButton: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.primary + "40",
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: -0.2,
  },
  termsText: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: "center",
    marginTop: 8,
  },
});
