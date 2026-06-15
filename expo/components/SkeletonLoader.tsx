import { memo, useEffect, useRef } from "react";
import { View, Animated, StyleSheet, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "@/hooks/useTheme";

// ─── Base shimmer primitives ─────────────────────────────────────

const Shimmer = memo(function Shimmer({ width, height, borderRadius = 8, style }: {
  width: number | string;
  height: number | string;
  borderRadius?: number;
  style?: object;
}) {
  const { colors } = useTheme();
  const translateX = useRef(new Animated.Value(-1)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(translateX, { toValue: 1, duration: 1200, useNativeDriver: true }),
        Animated.delay(400),
        Animated.timing(translateX, { toValue: -1, duration: 0, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [translateX]);

  const animStyle = {
    transform: [
      {
        translateX: translateX.interpolate({
          inputRange: [-1, 1],
          outputRange: [-300, 300],
        }),
      },
    ],
  };

  return (
    <View
      style={[
        {
          width: width as any,
          height: height as any,
          borderRadius,
          backgroundColor: colors.bgHighlight,
          overflow: "hidden",
        },
        style,
      ]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, animStyle]}>
        <LinearGradient
          colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.45)", "rgba(255,255,255,0.7)", "rgba(255,255,255,0.45)", "rgba(255,255,255,0)"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
});

const ShimmerCircle = memo(function ShimmerCircle({ size = 40 }: { size?: number }) {
  return <Shimmer width={size} height={size} borderRadius={size / 2} />;
});

function ShimmerRow({ width: w }: { width: string }) {
  return <Shimmer width={w} height={13} borderRadius={6} />;
}

// ─── Composite skeletons ─────────────────────────────────────────

export const MarketCardSkeleton = memo(function MarketCardSkeleton() {
  const { colors } = useTheme();
  return (
    <View style={[s.card, { backgroundColor: colors.bgSurface, borderColor: colors.borderProminent }]}>
      <View style={s.row}>
        <View style={s.rowLeft}>
          <ShimmerCircle size={40} />
          <View style={{ gap: 6 }}>
            <ShimmerRow width="80" />
            <ShimmerRow width="50" />
          </View>
        </View>
        <Shimmer width={64} height={24} borderRadius={12} />
      </View>
      <View style={{ marginTop: 12, gap: 6 }}>
        <Shimmer width="70%" height={36} borderRadius={10} />
        <Shimmer width="30%" height={16} borderRadius={8} />
      </View>
      <Shimmer width="100%" height={56} borderRadius={8} style={{ marginTop: 12 }} />
      <View style={[s.metricsRow, { borderTopColor: colors.borderLight }]}>
        <Shimmer width={60} height={14} borderRadius={6} />
        <Shimmer width={60} height={14} borderRadius={6} />
        <Shimmer width={60} height={14} borderRadius={6} />
      </View>
    </View>
  );
});

export const SignalCardSkeleton = memo(function SignalCardSkeleton() {
  const { colors } = useTheme();
  return (
    <View style={[s.card, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
      <View style={s.row}>
        <Shimmer width={100} height={28} borderRadius={14} />
        <Shimmer width={80} height={20} borderRadius={8} />
      </View>
      <Shimmer width="100%" height={16} borderRadius={8} style={{ marginTop: 12 }} />
      <Shimmer width="80%" height={16} borderRadius={8} style={{ marginTop: 6 }} />
      <View style={{ marginTop: 14 }}>
        <Shimmer width="40%" height={12} borderRadius={6} style={{ marginBottom: 6 }} />
        <Shimmer width="100%" height={6} borderRadius={3} />
      </View>
      <View style={[s.reasonsRow, { borderTopColor: colors.borderLight }]}>
        <Shimmer width="30%" height={12} borderRadius={6} />
        <View style={{ gap: 8, marginTop: 8 }}>
          <View style={s.reasonRow}>
            <Shimmer width={6} height={6} borderRadius={3} style={{ marginTop: 6 }} />
            <Shimmer width="70%" height={14} borderRadius={6} />
          </View>
          <View style={s.reasonRow}>
            <Shimmer width={6} height={6} borderRadius={3} style={{ marginTop: 6 }} />
            <Shimmer width="60%" height={14} borderRadius={6} />
          </View>
        </View>
      </View>
    </View>
  );
});

export const OverviewCardsSkeleton = memo(function OverviewCardsSkeleton() {
  const { colors } = useTheme();
  const card = (h: number) => (
    <View style={[s.overviewCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderProminent }]}>
      <Shimmer width="50%" height={12} borderRadius={6} />
      <Shimmer width="80%" height={28} borderRadius={10} style={{ marginTop: 8 }} />
      <Shimmer width="40%" height={14} borderRadius={6} style={{ marginTop: 6 }} />
    </View>
  );
  return <View style={s.overviewGrid}>{card(120)}<View style={{ width: 10 }} />{card(120)}<View style={{ width: 10 }} />{card(120)}<View style={{ width: 10 }} />{card(120)}</View>;
});

export const PriceBannerSkeleton = memo(function PriceBannerSkeleton() {
  const { colors } = useTheme();
  return (
    <View style={[s.banner, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
      <Shimmer width="40%" height={12} borderRadius={6} style={{ alignSelf: "center" }} />
      <Shimmer width="50%" height={36} borderRadius={10} style={{ alignSelf: "center", marginTop: 8 }} />
      <Shimmer width="25%" height={14} borderRadius={6} style={{ alignSelf: "center", marginTop: 6 }} />
    </View>
  );
});

export const IndicatorCardSkeleton = memo(function IndicatorCardSkeleton() {
  const { colors } = useTheme();
  return (
    <View style={[s.indicatorCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderLight }]}>
      <Shimmer width="50%" height={16} borderRadius={8} />
      <View style={[s.row, { marginTop: 12 }]}>
        <Shimmer width="100" height={28} borderRadius={10} />
        <Shimmer width="60" height={20} borderRadius={8} />
      </View>
      <Shimmer width="100%" height={12} borderRadius={6} style={{ marginTop: 10 }} />
    </View>
  );
});

export { Shimmer, ShimmerCircle };

// ─── Styles ──────────────────────────────────────────────────────

const s = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 2,
    padding: 16,
    marginBottom: 12,
    ...Platform.select({ ios: { shadowOpacity: 0.06, shadowOffset: { width: 0, height: 2 }, shadowRadius: 8 }, android: { elevation: 3 } }),
  },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rowLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  metricsRow: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, paddingTop: 12, marginTop: 12 },
  reasonsRow: { borderTopWidth: 1, paddingTop: 12, marginTop: 12 },
  reasonRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 6 },
  overviewGrid: { flexDirection: "row", flexWrap: "wrap", marginBottom: 12 },
  overviewCard: {
    flex: 1, minWidth: "42%", borderRadius: 16, paddingVertical: 18, paddingHorizontal: 14,
    borderWidth: 2, marginBottom: 10,
    ...Platform.select({ ios: { shadowOpacity: 0.06, shadowOffset: { width: 0, height: 2 }, shadowRadius: 8 }, android: { elevation: 3 } }),
  },
  banner: { alignItems: "center", marginBottom: 20, paddingVertical: 24, borderRadius: 16, borderWidth: 1, gap: 4 },
  indicatorCard: { marginBottom: 12, borderRadius: 16, borderWidth: 1, padding: 16 },
});
