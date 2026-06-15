import { memo } from "react";
import { View, StyleSheet } from "react-native";
import Svg, { Polyline } from "react-native-svg";

interface SparklineChartProps {
  data: number[];
  color: string;
  height: number;
}

const SparklineChart = memo(function SparklineChart({ data, color, height }: SparklineChartProps) {
  if (!data.length) return null;

  const width = 100; // percentage-based via viewBox
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;

  const points = data
    .map((val, i) => {
      const x = (i / (data.length - 1)) * 100;
      const y = height - ((val - min) / range) * height;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <View style={styles.container}>
      <Svg viewBox={`0 0 100 ${height}`} style={{ width: "100%", height }}>
        <Polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth={1.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
});

export default SparklineChart;

const styles = StyleSheet.create({
  container: {
    borderRadius: 8,
    overflow: "hidden",
  },
});
