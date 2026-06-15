package com.rork.optionflow.ui.screens.analysis

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.TrendingDown
import androidx.compose.material.icons.automirrored.filled.TrendingUp
import androidx.compose.material.icons.filled.GpsFixed
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.rork.optionflow.data.PaperPosition
import com.rork.optionflow.ui.AppViewModel
import com.rork.optionflow.ui.components.clickableCard
import com.rork.optionflow.ui.components.formatInt
import com.rork.optionflow.ui.theme.AppColors
import com.rork.optionflow.ui.theme.appColors
import kotlin.math.max
import kotlin.math.min

private fun positionPayoffAt(pos: PaperPosition, s: Double): Double {
    val intrinsic = if (pos.optionType == "call") max(s - pos.strike, 0.0) else max(pos.strike - s, 0.0)
    val perUnit = if (pos.side == "buy") intrinsic - pos.entryPrice else pos.entryPrice - intrinsic
    return perUnit * pos.quantity
}

private fun totalPayoffAt(positions: List<PaperPosition>, s: Double): Double = positions.sumOf { positionPayoffAt(it, s) }

@Composable
fun AnalysisScreen(vm: AppViewModel, nav: NavHostController) {
    val colors = appColors
    val paper by vm.paper.collectAsState()

    val currencies = remember(paper.positions) { paper.positions.map { it.currency }.distinct() }
    var activeCcy by remember { mutableStateOf(currencies.firstOrNull() ?: "BTC") }
    val ccy = if (currencies.contains(activeCcy)) activeCcy else currencies.firstOrNull() ?: "BTC"
    val legs = remember(paper.positions, ccy) { paper.positions.filter { it.currency == ccy } }

    val spot = remember(ccy, legs) {
        val id = if (ccy == "BTC") com.rork.optionflow.data.Currency.BTC else com.rork.optionflow.data.Currency.ETH
        vm.spotPrice(id).takeIf { it > 0 } ?: legs.firstOrNull()?.strike ?: 0.0
    }

    val range = remember(legs, spot) {
        val strikes = legs.map { it.strike }
        val anchor = if (spot > 0) spot else strikes.firstOrNull() ?: 1.0
        val minRef = min(anchor, strikes.minOrNull() ?: anchor)
        val maxRef = max(anchor, strikes.maxOrNull() ?: anchor)
        val pad = max(anchor * 0.25, max((maxRef - minRef) * 0.6, 1.0))
        max(0.0, minRef - pad) to (maxRef + pad)
    }
    val (lo, hi) = range

    val points = remember(legs, lo, hi) {
        if (legs.isEmpty() || hi <= lo) emptyList()
        else (0..80).map { val s = lo + (hi - lo) * it / 80; s to totalPayoffAt(legs, s) }
    }

    Column(Modifier.fillMaxSize().background(colors.bg)) {
        // Header
        Row(
            Modifier.fillMaxWidth().background(colors.bgSurface).border(0.dp, Color.Transparent).padding(horizontal = 12.dp, vertical = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(Modifier.size(40.dp).clickableCard { nav.popBackStack() }, contentAlignment = Alignment.Center) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back", tint = colors.textPrimary)
            }
            Text("$ccy Strategy", color = colors.textPrimary, fontSize = 18.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f), textAlign = TextAlign.Center)
            Box(Modifier.size(40.dp))
        }

        if (legs.isEmpty()) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text("No positions to analyze. Place a trade first.", color = colors.textMuted, fontSize = 14.sp)
            }
            return
        }

        Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            if (currencies.size > 1) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    currencies.forEach { c ->
                        val active = c == ccy
                        Box(
                            Modifier.weight(1f).clip(RoundedCornerShape(12.dp))
                                .background(if (active) colors.primary.copy(alpha = 0.07f) else colors.bgSurface)
                                .border(1.5.dp, if (active) colors.primary else colors.borderLight, RoundedCornerShape(12.dp))
                                .clickableCard { activeCcy = c }.padding(vertical = 10.dp),
                            contentAlignment = Alignment.Center,
                        ) { Text(c, color = if (active) colors.primary else colors.textSecondary, fontSize = 14.sp, fontWeight = FontWeight.Bold) }
                    }
                }
            }

            // Summary
            val maxProfit = points.maxOfOrNull { it.second } ?: 0.0
            val maxLoss = points.minOfOrNull { it.second } ?: 0.0
            val breakevens = ArrayList<Double>()
            for (i in 1 until points.size) {
                val a = points[i - 1]; val b = points[i]
                if ((a.second <= 0 && b.second >= 0) || (a.second >= 0 && b.second <= 0)) {
                    val t = if (a.second == b.second) 0.0 else a.second / (a.second - b.second)
                    breakevens.add(a.first + (b.first - a.first) * t)
                }
            }
            val currentPnl = totalPayoffAt(legs, spot)

            AnalysisCard(colors, "Payoff Summary", "At expiry · ${legs.size} leg${if (legs.size > 1) "s" else ""} · Spot $" + formatInt(spot)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    SummaryCell("Max Profit", "$" + formatInt(maxProfit), colors.green, colors, Modifier.weight(1f))
                    SummaryCell("Max Loss", "$" + formatInt(maxLoss), colors.red, colors, Modifier.weight(1f))
                }
                Spacer(Modifier.height(10.dp))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    SummaryCell("Breakeven", if (breakevens.isNotEmpty()) breakevens.joinToString(" / ") { "$" + formatInt(it) } else "—", colors.textPrimary, colors, Modifier.weight(1f))
                    SummaryCell("P&L @ Spot", (if (currentPnl >= 0) "+" else "") + "$" + formatInt(currentPnl), if (currentPnl >= 0) colors.green else colors.red, colors, Modifier.weight(1f))
                }
            }

            // Chart
            AnalysisCard(colors, "Payoff Chart", "P&L vs $ccy price at expiry") {
                PayoffChart(points, spot, colors)
                Spacer(Modifier.height(12.dp))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center) {
                    LegendDot(colors.green, "Profit", colors); Spacer(Modifier.width(16.dp))
                    LegendDot(colors.red, "Loss", colors); Spacer(Modifier.width(16.dp))
                    LegendDot(colors.blue, "Spot", colors)
                }
            }

            // Simulator
            var movePct by remember { mutableStateOf(0) }
            val simSpot = spot * (1 + movePct / 100.0)
            val simPnl = totalPayoffAt(legs, simSpot)
            AnalysisCard(colors, "P&L Simulator", "Project returns by moving the underlying", icon = Icons.Filled.GpsFixed) {
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background((if (simPnl >= 0) colors.green else colors.red).copy(alpha = 0.12f)).padding(16.dp),
                    horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Text("Projected P&L", color = if (simPnl >= 0) colors.green else colors.red, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                        Text((if (simPnl >= 0) "+" else "") + "$" + "%.2f".format(simPnl), color = if (simPnl >= 0) colors.green else colors.red, fontSize = 26.sp, fontWeight = FontWeight.ExtraBold)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text("$ccy @", color = colors.textMuted, fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
                        Text("$" + formatInt(simSpot), color = colors.textPrimary, fontSize = 16.sp, fontWeight = FontWeight.ExtraBold)
                        Text((if (movePct >= 0) "+" else "") + "$movePct%", color = if (movePct >= 0) colors.green else colors.red, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                    }
                }
                Spacer(Modifier.height(12.dp))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    StepBtn("−1%", colors, Modifier.weight(1f)) { movePct = (movePct - 1).coerceIn(-50, 50) }
                    StepBtn("Reset", colors, Modifier.weight(1f)) { movePct = 0 }
                    StepBtn("+1%", colors, Modifier.weight(1f)) { movePct = (movePct + 1).coerceIn(-50, 50) }
                }
                Spacer(Modifier.height(10.dp))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                    listOf(-20, -10, -5, 5, 10, 20).forEach { p ->
                        val active = movePct == p
                        Box(
                            Modifier.weight(1f).clip(RoundedCornerShape(10.dp))
                                .background(if (active) colors.primary.copy(alpha = 0.07f) else colors.bgElevated)
                                .border(1.5.dp, if (active) colors.primary else colors.borderLight, RoundedCornerShape(10.dp))
                                .clickableCard { movePct = p }.padding(vertical = 9.dp),
                            contentAlignment = Alignment.Center,
                        ) { Text((if (p > 0) "+" else "") + "$p%", color = if (active) colors.primary else colors.textSecondary, fontSize = 12.sp, fontWeight = FontWeight.Bold) }
                    }
                }
            }

            // Payoff table
            val tableRows = if (hi > lo) (0..8).map { val s = lo + (hi - lo) * it / 8; s to totalPayoffAt(legs, s) } else emptyList()
            AnalysisCard(colors, "Payoff Table", null) {
                Row(Modifier.fillMaxWidth().padding(bottom = 10.dp)) {
                    Text("$ccy PRICE", color = colors.textMuted, fontSize = 11.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                    Text("MOVE", color = colors.textMuted, fontSize = 11.sp, fontWeight = FontWeight.Bold, modifier = Modifier.width(70.dp), textAlign = TextAlign.Center)
                    Text("P&L", color = colors.textMuted, fontSize = 11.sp, fontWeight = FontWeight.Bold, modifier = Modifier.width(80.dp), textAlign = TextAlign.End)
                }
                tableRows.forEach { (s, pnl) ->
                    val move = if (spot > 0) (s - spot) / spot * 100 else 0.0
                    val profit = pnl >= 0
                    Row(Modifier.fillMaxWidth().padding(vertical = 11.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text("$" + formatInt(s), color = colors.textPrimary, fontSize = 14.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                        Text((if (move >= 0) "+" else "") + "%.1f%%".format(move), color = colors.textSecondary, fontSize = 13.sp, modifier = Modifier.width(70.dp), textAlign = TextAlign.Center)
                        Text((if (profit) "+" else "") + "$" + formatInt(pnl), color = if (profit) colors.green else colors.red, fontSize = 14.sp, fontWeight = FontWeight.ExtraBold, modifier = Modifier.width(80.dp), textAlign = TextAlign.End)
                    }
                }
            }

            // Legs
            AnalysisCard(colors, "Strategy Legs", null) {
                legs.forEach { l ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 11.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Icon(if (l.side == "buy") Icons.AutoMirrored.Filled.TrendingUp else Icons.AutoMirrored.Filled.TrendingDown, null, tint = if (l.side == "buy") colors.green else colors.red, modifier = Modifier.size(14.dp))
                            Text((if (l.side == "buy") "Long" else "Short") + " $" + formatInt(l.strike) + " " + if (l.optionType == "call") "CE" else "PE", color = colors.textPrimary, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                        }
                        Text("${l.quantity} @ $" + "%.2f".format(l.entryPrice), color = colors.textMuted, fontSize = 12.sp)
                    }
                }
            }
            Spacer(Modifier.height(32.dp))
        }
    }
}

@Composable
private fun AnalysisCard(colors: AppColors, title: String, sub: String?, icon: androidx.compose.ui.graphics.vector.ImageVector? = null, content: @Composable () -> Unit) {
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(colors.bgSurface).border(1.dp, colors.borderLight, RoundedCornerShape(16.dp)).padding(14.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            if (icon != null) Icon(icon, null, tint = colors.primary, modifier = Modifier.size(16.dp))
            Text(title, color = colors.textPrimary, fontSize = 16.sp, fontWeight = FontWeight.ExtraBold)
        }
        if (sub != null) { Spacer(Modifier.height(2.dp)); Text(sub, color = colors.textMuted, fontSize = 12.sp) }
        Spacer(Modifier.height(14.dp))
        content()
    }
}

@Composable
private fun SummaryCell(label: String, value: String, color: Color, colors: AppColors, modifier: Modifier) {
    Column(modifier.clip(RoundedCornerShape(12.dp)).background(colors.bgHighlight).padding(12.dp)) {
        Text(label.uppercase(), color = colors.textMuted, fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.height(5.dp))
        Text(value, color = color, fontSize = 16.sp, fontWeight = FontWeight.ExtraBold, maxLines = 1)
    }
}

@Composable
private fun LegendDot(color: Color, label: String, colors: AppColors) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
        Box(Modifier.size(9.dp).clip(RoundedCornerShape(5.dp)).background(color))
        Text(label, color = colors.textMuted, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun StepBtn(label: String, colors: AppColors, modifier: Modifier, onClick: () -> Unit) {
    Box(modifier.clip(RoundedCornerShape(12.dp)).background(colors.bgHighlight).clickableCard(onClick = onClick).padding(vertical = 12.dp), contentAlignment = Alignment.Center) {
        Text(label, color = colors.textPrimary, fontSize = 14.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun PayoffChart(points: List<Pair<Double, Double>>, spot: Double, colors: AppColors) {
    if (points.size < 2) {
        Box(Modifier.fillMaxWidth().height(200.dp), contentAlignment = Alignment.Center) { Text("Not enough data", color = colors.textMuted) }
        return
    }
    val minX = points.minOf { it.first }
    val maxX = points.maxOf { it.first }
    val maxY = max(points.maxOf { it.second }, 0.0)
    val minY = min(points.minOf { it.second }, 0.0)
    val rangeY = (maxY - minY).takeIf { it != 0.0 } ?: 1.0

    Canvas(Modifier.fillMaxWidth().height(200.dp)) {
        val pad = 6f
        val w = size.width; val h = size.height
        fun xOf(s: Double) = pad + ((s - minX) / (maxX - minX).coerceAtLeast(1.0)).toFloat() * (w - pad * 2)
        fun yOf(v: Double) = pad + (1 - ((v - minY) / rangeY)).toFloat() * (h - pad * 2)
        val zeroY = yOf(0.0)
        val spotX = xOf(spot.coerceIn(minX, maxX))

        // bands
        drawRect(colors.green.copy(alpha = 0.05f), topLeft = Offset(0f, pad), size = androidx.compose.ui.geometry.Size(w, (zeroY - pad).coerceAtLeast(0f)))
        drawRect(colors.red.copy(alpha = 0.05f), topLeft = Offset(0f, zeroY), size = androidx.compose.ui.geometry.Size(w, (h - pad - zeroY).coerceAtLeast(0f)))

        val dash = PathEffect.dashPathEffect(floatArrayOf(8f, 8f))
        drawLine(colors.textMuted, Offset(pad, zeroY), Offset(w - pad, zeroY), strokeWidth = 1f, pathEffect = dash)
        drawLine(colors.blue, Offset(spotX, pad), Offset(spotX, h - pad), strokeWidth = 2f, pathEffect = PathEffect.dashPathEffect(floatArrayOf(6f, 6f)))

        // payoff segments colored by sign
        var i = 0
        while (i < points.size - 1) {
            val a = points[i]; val b = points[i + 1]
            val color = if (a.second >= 0) colors.green else colors.red
            val path = Path().apply { moveTo(xOf(a.first), yOf(a.second)); lineTo(xOf(b.first), yOf(b.second)) }
            drawPath(path, color, style = Stroke(width = 5f, cap = StrokeCap.Round))
            i++
        }
    }
}
