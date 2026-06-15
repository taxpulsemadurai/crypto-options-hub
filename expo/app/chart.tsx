import { View, Text, StyleSheet, Platform, TouchableOpacity, ActivityIndicator } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { WebView } from "react-native-webview";
import { useTheme } from "@/hooks/useTheme";

const COIN_CONFIG: Record<string, { name: string; tvSymbol: string; color: string }> = {
  bitcoin: { name: "Bitcoin", tvSymbol: "BINANCE:BTCUSDT", color: "#F7931A" },
  ethereum: { name: "Ethereum", tvSymbol: "BINANCE:ETHUSDT", color: "#627EEA" },
};

export default function ChartScreen() {
  const { coinId } = useLocalSearchParams<{ coinId: string }>();
  const router = useRouter();
  const { colors, mode } = useTheme();

  const config = COIN_CONFIG[coinId ?? ""];
  if (!config) {
    return (
      <View style={[styles.container, { backgroundColor: colors.bg }]}>
        <Text style={{ color: colors.textPrimary }}>Invalid asset</Text>
      </View>
    );
  }

  const tvTheme = mode === "dark" ? "dark" : "light";
  const bgHex = colors.bgSurface.replace("#", "");
  const toolbarBg = colors.bgHighlight.replace("#", "");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; background: #${bgHex}; overflow: hidden; }
    #tv-chart-container { width: 100%; height: 100%; }
  </style>
</head>
<body>
  <div id="tv-chart-container"></div>
  <script type="text/javascript" src="https://s3.tradingview.com/tv.js"></script>
  <script type="text/javascript">
    function initChart() {
      if (typeof TradingView === 'undefined') {
        setTimeout(initChart, 200);
        return;
      }
      new TradingView.widget({
        "container_id": "tv-chart-container",
        "symbol": "${config.tvSymbol}",
        "interval": "60",
        "timezone": "Etc/UTC",
        "theme": "${tvTheme}",
        "style": "1",
        "locale": "en",
        "toolbar_bg": "#${toolbarBg}",
        "enable_publishing": false,
        "hide_top_toolbar": false,
        "hide_side_toolbar": false,
        "allow_symbol_change": false,
        "save_image": false,
        "details": false,
        "hotlist": false,
        "calendar": false,
        "studies": [
          "MASimple@tv-basicstudies",
          "RSI@tv-basicstudies",
          "Volume@tv-basicstudies",
          "BB@tv-basicstudies"
        ],
        "width": "100%",
        "height": "100%"
      });
    }
    document.addEventListener('DOMContentLoaded', initChart);
    initChart();
  </script>
</body>
</html>`;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Custom Header */}
      <View style={[styles.header, { backgroundColor: colors.bgSurface, borderBottomColor: colors.borderLight }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton} activeOpacity={0.7}>
          <ArrowLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
            {config.name}
          </Text>
          <View style={[styles.badge, { backgroundColor: config.color + "18" }]}>
            <Text style={[styles.badgeText, { color: config.color }]}>
              {coinId === "bitcoin" ? "BTC/USDT" : "ETH/USDT"}
            </Text>
          </View>
        </View>
        <View style={styles.backButton} />
      </View>

      {/* Chart */}
      <View style={styles.chartContainer}>
        <WebView
          source={{ html }}
          style={styles.webview}
          javaScriptEnabled
          domStorageEnabled
          startInLoadingState
          renderLoading={() => (
            <View style={[styles.loading, { backgroundColor: colors.bgSurface }]}>
              <ActivityIndicator size="large" color={config.color} />
              <Text style={[styles.loadingText, { color: colors.textMuted }]}>
                Loading {config.name} chart...
              </Text>
            </View>
          )}
          scrollEnabled={false}
          bounces={false}
        />
      </View>

      {/* Footer timeframe bar */}
      <View style={[styles.footer, { backgroundColor: colors.bgSurface, borderTopColor: colors.borderLight }]}>
        <Text style={[styles.footerText, { color: colors.textMuted }]}>
          Real-time chart powered by TradingView
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingTop: Platform.OS === "ios" ? 56 : 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 10,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  chartContainer: {
    flex: 1,
    overflow: "hidden",
  },
  webview: {
    flex: 1,
    backgroundColor: "transparent",
  },
  loading: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: "500",
  },
  footer: {
    paddingVertical: 10,
    alignItems: "center",
    borderTopWidth: 1,
  },
  footerText: {
    fontSize: 11,
    fontWeight: "500",
  },
});
