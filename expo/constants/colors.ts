// Trading Pulse — Premium UI Theme (Univest-inspired)
// Supports Light and Dark mode

export interface ColorPalette {
  bg: string;
  bgSurface: string;
  bgElevated: string;
  bgHighlight: string;
  primary: string;
  primaryLight: string;
  accent: string;
  accentLight: string;
  green: string;
  greenLight: string;
  red: string;
  redLight: string;
  blue: string;
  blueLight: string;
  gold: string;
  goldLight: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;
  border: string;
  borderLight: string;
  borderProminent: string;
  glassBg: string;
  glassBorder: string;
  cardShadow: string;
  cardShadowElevated: string;
  bullish: string;
  bearish: string;
  neutral: string;
}

export const lightColors: ColorPalette = {
  bg: "#F5F6FA",
  bgSurface: "#FFFFFF",
  bgElevated: "#FAFBFC",
  bgHighlight: "#F0F2F8",
  primary: "#1E3A5F",
  primaryLight: "#2E5080",
  accent: "#2563EB",
  accentLight: "#3B82F6",
  green: "#10B981",
  greenLight: "#D1FAE5",
  red: "#EF4444",
  redLight: "#FEE2E2",
  blue: "#2563EB",
  blueLight: "#DBEAFE",
  gold: "#F59E0B",
  goldLight: "#FEF3C7",
  textPrimary: "#111827",
  textSecondary: "#6B7280",
  textMuted: "#9CA3AF",
  textInverse: "#FFFFFF",
  border: "#E5E7EB",
  borderLight: "#F3F4F6",
  borderProminent: "#D1D5DB",
  glassBg: "#FFFFFF",
  glassBorder: "#E5E7EB",
  cardShadow: "rgba(0,0,0,0.06)",
  cardShadowElevated: "rgba(0,0,0,0.12)",
  bullish: "#10B981",
  bearish: "#EF4444",
  neutral: "#6B7280",
};

export const darkColors: ColorPalette = {
  bg: "#0F1119",
  bgSurface: "#1A1D2E",
  bgElevated: "#222538",
  bgHighlight: "#2A2D3E",
  primary: "#5B8DEF",
  primaryLight: "#7AA5F5",
  accent: "#3B82F6",
  accentLight: "#60A5FA",
  green: "#34D399",
  greenLight: "#064E3B",
  red: "#F87171",
  redLight: "#450A0A",
  blue: "#3B82F6",
  blueLight: "#1E3A5F",
  gold: "#FBBF24",
  goldLight: "#3D2E00",
  textPrimary: "#F1F5F9",
  textSecondary: "#94A3B8",
  textMuted: "#64748B",
  textInverse: "#0F1119",
  border: "#2D3148",
  borderLight: "#242840",
  borderProminent: "#3D4260",
  glassBg: "#1A1D2E",
  glassBorder: "#2D3148",
  cardShadow: "rgba(0,0,0,0.3)",
  cardShadowElevated: "rgba(0,0,0,0.5)",
  bullish: "#34D399",
  bearish: "#F87171",
  neutral: "#94A3B8",
};

// Legacy default export for backward compatibility
export default lightColors;
