package com.rork.optionflow.ui.components

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.rork.optionflow.ui.theme.appColors
import java.text.NumberFormat
import java.util.Locale
import kotlin.math.abs

/** Clickable without the default ripple-bound indication artifacts; disables when [enabled] is false. */
fun Modifier.clickableCard(enabled: Boolean = true, onClick: () -> Unit): Modifier = composed {
    clickable(enabled = enabled, onClick = onClick)
}

/** Shimmering skeleton placeholder. */
@Composable
fun Shimmer(modifier: Modifier = Modifier, cornerRadius: Int = 8) {
    val colors = appColors
    val transition = rememberInfiniteTransition(label = "shimmer")
    val alpha by transition.animateFloat(
        initialValue = 0.35f,
        targetValue = 0.85f,
        animationSpec = infiniteRepeatable(tween(900), RepeatMode.Reverse),
        label = "alpha",
    )
    Box(
        modifier
            .clip(RoundedCornerShape(cornerRadius.dp))
            .background(colors.bgHighlight.copy(alpha = alpha))
    )
}

private val intFmt = NumberFormat.getNumberInstance(Locale.US).apply { maximumFractionDigits = 0 }

/** Formats a number with thousands separators and no decimals (e.g. 64,200). */
fun formatInt(value: Double): String = intFmt.format(value)

/** Formats a price with 2 decimals and thousands separators. */
fun formatPrice2(value: Double): String {
    val f = NumberFormat.getNumberInstance(Locale.US)
    f.minimumFractionDigits = 2; f.maximumFractionDigits = 2
    return f.format(value)
}

fun formatSignedInt(value: Double): String = (if (value >= 0) "+" else "") + formatInt(value)

fun formatPct(value: Double): String = (if (value >= 0) "+" else "") + "%.2f".format(value) + "%"

fun formatCompactUsd(value: Double): String {
    val a = abs(value)
    return when {
        a >= 1e9 -> "$" + "%.1f".format(value / 1e9) + "B"
        a >= 1e6 -> "$" + "%.1f".format(value / 1e6) + "M"
        a >= 1e3 -> "$" + "%.1f".format(value / 1e3) + "K"
        else -> "$" + "%.0f".format(value)
    }
}
