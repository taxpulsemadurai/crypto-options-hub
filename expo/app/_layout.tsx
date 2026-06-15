import { useEffect, useCallback } from "react";
import { View, Text, ActivityIndicator, StyleSheet, Platform } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import * as SplashScreen from "expo-splash-screen";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { SubscriptionProvider } from "@/hooks/useSubscription";
import { PaperTradingProvider } from "@/hooks/usePaperTrading";
import { ThemeProvider, useTheme } from "@/hooks/useTheme";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      retryDelay: (attempt) => Math.min(800 * Math.pow(2, attempt), 4000),
      refetchOnWindowFocus: false,
      staleTime: 15_000,
      gcTime: 5 * 60_000,
    },
  },
});

function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === "(auth)";
    const onPaywall = segments[0] === "paywall";

    if (!user && !inAuthGroup && !onPaywall) {
      // No user — send to auth
      router.replace("/(auth)");
    } else if (user && inAuthGroup) {
      // User signed in but still on auth screens — redirect
      // Check trial expiry first
      if (user.subscriptionStatus === "expired") {
        router.replace("/paywall");
      } else {
        router.replace("/(tabs)/dashboard");
      }
    } else if (user && !inAuthGroup && !onPaywall) {
      // User navigating normally — enforce trial gate
      if (user.subscriptionStatus === "expired") {
        router.replace("/paywall");
      }
    }
  }, [user, isLoading, segments]);

  // Fine-grained trial expiry check that runs on every user change
  const checkTrialExpiry = useCallback(() => {
    if (!user || user.subscriptionStatus !== "free_trial" || !user.trialExpiresAt) return;
    const now = new Date();
    const expiresAt = new Date(user.trialExpiresAt);
    if (now >= expiresAt && segments[0] !== "paywall") {
      // Trial just expired — kick to paywall. The useAuth signIn already
      // updates the DB, but this catches in-session expiry.
      router.replace("/paywall");
    }
  }, [user, segments]);

  useEffect(() => {
    checkTrialExpiry();
    // Re-check every 60 seconds in case trial expires mid-session
    const interval = setInterval(checkTrialExpiry, 60_000);
    return () => clearInterval(interval);
  }, [checkTrialExpiry]);

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  if (isLoading) {
    return <LoadingScreen />;
  }

  return <>{children}</>;
}

function LoadingScreen() {
  const { colors } = useTheme();
  return (
    <View style={[styles.loadingContainer, { backgroundColor: colors.bg }]}>
      <View style={[styles.loadingLogo, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "25" }]}>
        <Text style={[styles.loadingLogoText, { color: colors.primary }]}>TP</Text>
      </View>
      <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 20 }} />
    </View>
  );
}

function RootLayoutNav() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="paywall" options={{ animation: "fade" }} />
      <Stack.Screen
        name="chart"
        options={{
          presentation: "modal",
          animation: Platform.OS === "web" ? "none" : "slide_from_bottom",
        }}
      />
      <Stack.Screen
        name="analysis"
        options={{
          presentation: "modal",
          animation: Platform.OS === "web" ? "none" : "slide_from_bottom",
        }}
      />
      <Stack.Screen
        name="modal"
        options={{
          presentation: "modal",
          animation: Platform.OS === "web" ? "none" : "default",
        }}
      />
      <Stack.Screen name="+not-found" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <GestureHandlerRootView style={styles.gestureRoot}>
        <ThemeProvider>
          <AuthProvider>
            <SubscriptionProvider>
              <PaperTradingProvider>
                <AuthGate>
                  <RootLayoutNav />
                </AuthGate>
              </PaperTradingProvider>
            </SubscriptionProvider>
          </AuthProvider>
        </ThemeProvider>
      </GestureHandlerRootView>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  gestureRoot: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingLogo: {
    width: 64,
    height: 64,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
      },
      android: { elevation: 4 },
      default: {
        boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
      },
    }),
  },
  loadingLogoText: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -1,
  },
});
