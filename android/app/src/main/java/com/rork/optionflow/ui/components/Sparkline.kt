package com.rork.optionflow.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke

/** Lightweight sparkline polyline, mirroring the Expo SparklineChart. */
@Composable
fun Sparkline(data: List<Double>, color: Color, modifier: Modifier = Modifier) {
    if (data.size < 2) return
    val min = data.min()
    val max = data.max()
    val range = (max - min).takeIf { it != 0.0 } ?: 1.0

    Canvas(modifier) {
        val w = size.width
        val h = size.height
        val path = Path()
        data.forEachIndexed { i, v ->
            val x = (i.toFloat() / (data.size - 1)) * w
            val y = (h - ((v - min) / range).toFloat() * h)
            if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        drawPath(path, color = color, style = Stroke(width = 3f, cap = StrokeCap.Round))
    }
}
