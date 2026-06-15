package com.rork.optionflow.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ProvidableCompositionLocal
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.graphics.Color

/**
 * Custom design palette mirroring the Expo app's `constants/colors.ts`.
 * Supports light + dark mode. Access via [LocalAppColors] / `appColors()`.
 */
data class AppColors(
    val bg: Color,
    val bgSurface: Color,
    val bgElevated: Color,
    val bgHighlight: Color,
    val primary: Color,
    val primaryLight: Color,
    val accent: Color,
    val accentLight: Color,
    val green: Color,
    val greenLight: Color,
    val red: Color,
    val redLight: Color,
    val blue: Color,
    val blueLight: Color,
    val gold: Color,
    val goldLight: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val textMuted: Color,
    val textInverse: Color,
    val border: Color,
    val borderLight: Color,
    val borderProminent: Color,
    val isDark: Boolean,
)

val LightAppColors = AppColors(
    bg = Color(0xFFF5F6FA),
    bgSurface = Color(0xFFFFFFFF),
    bgElevated = Color(0xFFFAFBFC),
    bgHighlight = Color(0xFFF0F2F8),
    primary = Color(0xFF1E3A5F),
    primaryLight = Color(0xFF2E5080),
    accent = Color(0xFF2563EB),
    accentLight = Color(0xFF3B82F6),
    green = Color(0xFF10B981),
    greenLight = Color(0xFFD1FAE5),
    red = Color(0xFFEF4444),
    redLight = Color(0xFFFEE2E2),
    blue = Color(0xFF2563EB),
    blueLight = Color(0xFFDBEAFE),
    gold = Color(0xFFF59E0B),
    goldLight = Color(0xFFFEF3C7),
    textPrimary = Color(0xFF111827),
    textSecondary = Color(0xFF6B7280),
    textMuted = Color(0xFF9CA3AF),
    textInverse = Color(0xFFFFFFFF),
    border = Color(0xFFE5E7EB),
    borderLight = Color(0xFFF3F4F6),
    borderProminent = Color(0xFFD1D5DB),
    isDark = false,
)

val DarkAppColors = AppColors(
    bg = Color(0xFF0F1119),
    bgSurface = Color(0xFF1A1D2E),
    bgElevated = Color(0xFF222538),
    bgHighlight = Color(0xFF2A2D3E),
    primary = Color(0xFF5B8DEF),
    primaryLight = Color(0xFF7AA5F5),
    accent = Color(0xFF3B82F6),
    accentLight = Color(0xFF60A5FA),
    green = Color(0xFF34D399),
    greenLight = Color(0xFF064E3B),
    red = Color(0xFFF87171),
    redLight = Color(0xFF450A0A),
    blue = Color(0xFF3B82F6),
    blueLight = Color(0xFF1E3A5F),
    gold = Color(0xFFFBBF24),
    goldLight = Color(0xFF3D2E00),
    textPrimary = Color(0xFFF1F5F9),
    textSecondary = Color(0xFF94A3B8),
    textMuted = Color(0xFF64748B),
    textInverse = Color(0xFF0F1119),
    border = Color(0xFF2D3148),
    borderLight = Color(0xFF242840),
    borderProminent = Color(0xFF3D4260),
    isDark = true,
)

val LocalAppColors: ProvidableCompositionLocal<AppColors> = compositionLocalOf { LightAppColors }

/** Convenience accessor for the current [AppColors]. */
val appColors: AppColors
    @Composable get() = LocalAppColors.current

@Composable
fun AppTheme(
    darkTheme: Boolean,
    content: @Composable () -> Unit
) {
    val palette = if (darkTheme) DarkAppColors else LightAppColors
    val materialScheme = if (darkTheme) {
        darkColorScheme(
            primary = palette.primary,
            background = palette.bg,
            surface = palette.bgSurface,
            onBackground = palette.textPrimary,
            onSurface = palette.textPrimary,
        )
    } else {
        lightColorScheme(
            primary = palette.primary,
            background = palette.bg,
            surface = palette.bgSurface,
            onBackground = palette.textPrimary,
            onSurface = palette.textPrimary,
        )
    }

    CompositionLocalProvider(LocalAppColors provides palette) {
        MaterialTheme(
            colorScheme = materialScheme,
            typography = Typography(),
            content = content
        )
    }
}
