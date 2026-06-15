import { memo } from "react";
import { View, StyleSheet, Platform, type ViewProps } from "react-native";
import colors from "@/constants/colors";

interface GlassCardProps extends ViewProps {
  glowColor?: string;
}

const GlassCard = memo(function GlassCard({ children, style, glowColor, ...props }: GlassCardProps) {
  return (
    <View
      style={[
        styles.card,
        glowColor ? { borderColor: glowColor + "20" } : {},
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
});

export default GlassCard;

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgSurface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: 16,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
      },
      android: { elevation: 2 },
    }),
  },
});
