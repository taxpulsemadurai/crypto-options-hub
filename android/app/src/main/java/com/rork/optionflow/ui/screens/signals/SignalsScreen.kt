package com.rork.optionflow.ui.screens.signals

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowDownward
import androidx.compose.material.icons.filled.ArrowUpward
import androidx.compose.material.icons.filled.Remove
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.rork.optionflow.data.Currency
import com.rork.optionflow.data.Indicators
import com.rork.optionflow.ui.AppViewModel
import com.rork.optionflow.ui.components.Shimmer
import com.rork.optionflow.ui.components.clickableCard
import com.rork.optionflow.ui.components.formatInt
import com.rork.optionflow.ui.components.formatPct
import com.rork.optionflow.ui.theme.AppColors
import com.rork.optionflow.ui.theme.appColors

@Composable
fun SignalsScreen(vm: AppViewModel) {
    val colors = appColors
    val market by vm.market.collectAsState()
    val ohlcvMap by vm.ohlcv.collectAsState()

    var selectedCoin by remember { mutableStateOf(Currency.BTC) }
    var perspective by remember { mutableStateOf("buyer") }
    var timeframe by remember { mutableStateOf("1h") }

    val options by vm.options(selectedCoin).collectAsState()
    val coinId = if (selectedCoin == Currency.BTC) "bitcoin" else "ethereum"
    val coin = market.coins.find { it.id == coinId }
    val ohlcv = ohlcvMap[coinId] ?: emptyList()

    // Compute indicators
    val filtered = remember(options.summaries) {
        val callStrikes = ArrayList<Indicators.StrikeOI>()
        val putStrikes = ArrayList<Indicators.StrikeOI>()
        for (s in options.summaries) {
            val parts = s.instrumentName.split("-")
            val strike = parts.getOrNull(2)?.toDoubleOrNull() ?: 0.0
            if (s.instrumentName.contains("-C")) callStrikes.add(Indicators.StrikeOI(strike, s.openInterest))
            else if (s.instrumentName.contains("-P")) putStrikes.add(Indicators.StrikeOI(strike, s.openInterest))
        }
        callStrikes to putStrikes
    }
    val pcr = remember(filtered) { Indicators.calculatePCR(filtered.first.sumOf { it.oi }, filtered.second.sumOf { it.oi }) }
    val oi = remember(filtered) { Indicators.analyzeOpenInterest(filtered.first, filtered.second) }
    val sr = remember(ohlcv, coin) { if (ohlcv.isNotEmpty() && coin != null) Indicators.calculateSupportResistance(ohlcv, coin.currentPrice) else emptyList() }
    val maxPain = remember(oi, coin) { coin?.let { Indicators.analyzeMaxPain(oi.maxPain, it.currentPrice) } }
    val srSignal = remember(sr, coin) { if (sr.isNotEmpty() && coin != null) Indicators.calculateSRSignal(sr, coin.currentPrice) else null }
    val iv = remember(ohlcv, coin) { if (ohlcv.isNotEmpty() && coin != null) Indicators.calculateImpliedVolatility(ohlcv, coin.currentPrice) else null }
    val signal = remember(pcr, sr, oi, iv, coin, perspective, timeframe) {
        if (coin == null || sr.isEmpty()) null
        else if (perspective == "buyer") Indicators.generateBuyerSignal(pcr, sr, oi, coin.currentPrice, iv, timeframe)
        else Indicators.generateSellerSignal(pcr, sr, oi, coin.currentPrice, iv, timeframe)
    }

    val isLoading = market.isLoading || options.isLoading
    val tfInfo = Indicators.timeframes[timeframe]!!

    Column(
        Modifier.fillMaxWidth().background(colors.bg).verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        // Coin selector
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(Currency.BTC to "Bitcoin", Currency.ETH to "Ethereum").forEach { (c, name) ->
                val active = selectedCoin == c
                Box(
                    Modifier.weight(1f).clip(RoundedCornerShape(12.dp))
                        .background(if (active) colors.primary.copy(alpha = 0.06f) else colors.bgSurface)
                        .border(1.dp, if (active) colors.primary.copy(alpha = 0.19f) else colors.borderLight, RoundedCornerShape(12.dp))
                        .clickableCard { selectedCoin = c }.padding(vertical = 12.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text("$name Options", color = if (active) colors.primary else colors.textSecondary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }

        // Perspective toggle
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(colors.bgSurface)
                .border(1.dp, colors.borderLight, RoundedCornerShape(14.dp)).padding(3.dp),
            horizontalArrangement = Arrangement.spacedBy(3.dp),
        ) {
            listOf("buyer" to "Option Buyer", "seller" to "Option Seller").forEach { (key, label) ->
                val active = perspective == key
                Box(
                    Modifier.weight(1f).clip(RoundedCornerShape(12.dp))
                        .background(if (active) colors.bgHighlight else Color.Transparent)
                        .clickableCard { perspective = key }.padding(vertical = 10.dp),
                    contentAlignment = Alignment.Center,
                ) { Text(label, color = if (active) colors.textPrimary else colors.textMuted, fontSize = 13.sp, fontWeight = FontWeight.SemiBold) }
            }
        }

        // Timeframe
        SectionTitle("Timeframe — ${tfInfo.label} (${tfInfo.group.name.lowercase()})")
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Indicators.timeframes.keys.forEach { tf ->
                val active = timeframe == tf
                Box(
                    Modifier.clip(RoundedCornerShape(10.dp))
                        .background(if (active) colors.primary else colors.bgSurface)
                        .border(1.dp, if (active) colors.primary else colors.borderLight, RoundedCornerShape(10.dp))
                        .clickableCard { timeframe = tf }.padding(horizontal = 14.dp, vertical = 8.dp),
                ) { Text(Indicators.timeframes[tf]!!.label, color = if (active) colors.textInverse else colors.textSecondary, fontSize = 12.sp, fontWeight = FontWeight.Bold) }
            }
        }

        if (isLoading && signal == null) {
            Shimmer(Modifier.fillMaxWidth().height(120.dp), 16)
            Shimmer(Modifier.fillMaxWidth().height(160.dp), 16)
            Shimmer(Modifier.fillMaxWidth().height(120.dp), 16)
        } else {
            // Price banner
            if (coin != null) {
                Column(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(colors.bgSurface)
                        .border(1.dp, colors.borderLight, RoundedCornerShape(16.dp)).padding(vertical = 24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text("${coin.name} — Current Price", color = colors.textMuted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 0.5.sp)
                    Spacer(Modifier.height(6.dp))
                    Text("$" + "%,.2f".format(coin.currentPrice), color = colors.textPrimary, fontSize = 36.sp, fontWeight = FontWeight.ExtraBold)
                    Spacer(Modifier.height(6.dp))
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        val pos = coin.priceChangePercentage24h >= 0
                        Text(formatPct(coin.priceChangePercentage24h), color = if (pos) colors.green else colors.red, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                        Text("24h change", color = colors.textMuted, fontSize = 13.sp)
                    }
                }
            }

            // Trading Signal
            if (signal != null && coin != null) {
                SectionTitle("Trading Signal — ${tfInfo.label}")
                SignalCard(signal, colors)
            }

            SectionTitle("Technical Indicators")

            // S/R Signal
            if (srSignal != null && coin != null) {
                IndicatorCard("Support & Resistance Signal", colors) {
                    val sigColor = when (srSignal.signal) { "bullish" -> colors.green; "bearish" -> colors.red; else -> colors.primary }
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("BIAS", color = colors.textMuted, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                        Box(Modifier.weight(1f).height(8.dp).clip(RoundedCornerShape(4.dp)).background(colors.bgHighlight)) {
                            Box(Modifier.fillMaxWidth(((50 + srSignal.biasPercent / 2) / 100).toFloat().coerceIn(0.02f, 1f)).height(8.dp).background(sigColor))
                        }
                        Badge(if (srSignal.signal == "bullish") "BUY" else if (srSignal.signal == "bearish") "SELL" else "NEUTRAL", sigColor, colors)
                    }
                    Spacer(Modifier.height(12.dp))
                    srSignal.nearestResistance?.let { LadderRow("Resistance", it.price, "+%.2f%%".format(it.distancePercent), it.strength, colors.red, colors) }
                    Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(colors.primary.copy(alpha = 0.07f)).border(1.dp, colors.primary.copy(alpha = 0.25f), RoundedCornerShape(10.dp)).padding(10.dp)) {
                        Text("Current — $" + formatInt(coin.currentPrice), color = colors.primary, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                    }
                    srSignal.nearestSupport?.let { LadderRow("Support", it.price, "-%.2f%%".format(kotlin.math.abs(it.distancePercent)), it.strength, colors.green, colors) }
                    Spacer(Modifier.height(8.dp))
                    Hint(srSignal.implication, colors)
                }
            }

            // IV
            if (iv != null) {
                IndicatorCard("Implied Volatility (IV)", colors) {
                    val rankColor = when (iv.ivRank) { "low" -> colors.green; "extreme" -> colors.red; "high" -> colors.gold; else -> colors.primary }
                    Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                        Column(Modifier.weight(1f)) {
                            Text("%.1f%%".format(iv.currentIV), color = colors.textPrimary, fontSize = 28.sp, fontWeight = FontWeight.ExtraBold)
                            Spacer(Modifier.height(6.dp)); Badge(iv.ivRank.uppercase(), rankColor, colors)
                        }
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Detail("Percentile", "${iv.ivPercentile.toInt()}th", colors)
                            Detail("Avg IV", "%.1f%%".format(iv.avgIV), colors)
                        }
                    }
                    Spacer(Modifier.height(12.dp))
                    Box(Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(3.dp)).background(colors.bgHighlight)) {
                        Box(Modifier.fillMaxWidth((iv.ivPercentile / 100).toFloat().coerceIn(0f, 1f)).height(6.dp).background(rankColor))
                    }
                    Spacer(Modifier.height(10.dp)); Hint(iv.implication, colors)
                }
            }

            // Max Pain
            if (maxPain != null) {
                IndicatorCard("Max Pain", colors) {
                    val sigColor = when (maxPain.signal) { "bullish" -> colors.green; "bearish" -> colors.red; else -> colors.textSecondary }
                    Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                        Column(Modifier.weight(1f)) {
                            Text("$" + formatInt(maxPain.maxPain), color = colors.textPrimary, fontSize = 28.sp, fontWeight = FontWeight.ExtraBold)
                            Spacer(Modifier.height(6.dp)); Badge(maxPain.direction.uppercase(), sigColor, colors)
                        }
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Detail("Distance", formatPct(maxPain.distancePercent), colors)
                            Detail("Current", "$" + formatInt(maxPain.currentPrice), colors)
                        }
                    }
                    Spacer(Modifier.height(10.dp)); Hint(maxPain.implication, colors)
                }
            }

            // PCR
            IndicatorCard("Put-Call Ratio (PCR)", colors) {
                val sentColor = when (pcr.sentiment) { "bullish" -> colors.green; "bearish" -> colors.red; else -> colors.gold }
                Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                    Column(Modifier.weight(1f)) {
                        Text("%.3f".format(pcr.ratio), color = colors.textPrimary, fontSize = 28.sp, fontWeight = FontWeight.ExtraBold)
                        Spacer(Modifier.height(6.dp)); Badge(pcr.sentiment.uppercase(), sentColor, colors)
                    }
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Detail("Call OI", formatInt(pcr.totalCallOI), colors)
                        Detail("Put OI", formatInt(pcr.totalPutOI), colors)
                    }
                }
                Spacer(Modifier.height(8.dp)); Hint("PCR < 0.5 = Bullish | PCR > 0.7 = Bearish", colors)
            }

            // OI
            IndicatorCard("Open Interest Analysis", colors) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    OiMetric("Total OI", "$" + "%.1fM".format(oi.totalOI / 1e6), colors, Modifier.weight(1f))
                    OiMetric("Call OI", "$" + "%.1fM".format(oi.callOI / 1e6), colors, Modifier.weight(1f))
                }
                Spacer(Modifier.height(10.dp))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    OiMetric("Put OI", "$" + "%.1fM".format(oi.putOI / 1e6), colors, Modifier.weight(1f))
                    OiMetric("Max Pain", "$" + formatInt(oi.maxPain), colors, Modifier.weight(1f))
                }
            }

            // S/R levels
            if (sr.isNotEmpty()) {
                IndicatorCard("Support & Resistance", colors) {
                    sr.take(6).forEach { level ->
                        Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            val isRes = level.type == "resistance"
                            Box(Modifier.size(28.dp).clip(RoundedCornerShape(8.dp)).background((if (isRes) colors.red else colors.green).copy(alpha = 0.13f)), contentAlignment = Alignment.Center) {
                                Text(if (isRes) "R" else "S", color = if (isRes) colors.red else colors.green, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
                            }
                            Text("$" + formatInt(level.price), color = colors.textPrimary, fontSize = 16.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                            Text(level.strength, color = colors.textSecondary, fontSize = 11.sp)
                            Text("${level.touches} touches", color = colors.textMuted, fontSize = 11.sp)
                        }
                    }
                }
            }
        }
        Spacer(Modifier.height(24.dp))
    }
}

@Composable private fun SectionTitle(t: String) =
    Text(t.uppercase(), color = appColors.textSecondary, fontSize = 14.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.5.sp)

@Composable
private fun IndicatorCard(title: String, colors: AppColors, content: @Composable () -> Unit) {
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(colors.bgSurface)
            .border(1.dp, colors.borderLight, RoundedCornerShape(16.dp)).padding(16.dp),
    ) {
        Text(title, color = colors.textPrimary, fontSize = 16.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(12.dp))
        content()
    }
}

@Composable
private fun Badge(text: String, color: Color, colors: AppColors) {
    Box(Modifier.clip(RoundedCornerShape(8.dp)).background(color.copy(alpha = 0.13f)).padding(horizontal = 10.dp, vertical = 4.dp)) {
        Text(text, color = color, fontSize = 11.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.5.sp)
    }
}

@Composable
private fun Detail(label: String, value: String, colors: AppColors) {
    Column {
        Text(label.uppercase(), color = colors.textMuted, fontSize = 11.sp, fontWeight = FontWeight.Medium)
        Text(value, color = colors.textPrimary, fontSize = 16.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun Hint(text: String, colors: AppColors) =
    Text(text, color = colors.textMuted, fontSize = 11.sp, lineHeight = 16.sp)

@Composable
private fun OiMetric(label: String, value: String, colors: AppColors, modifier: Modifier = Modifier) {
    Column(modifier.clip(RoundedCornerShape(10.dp)).background(colors.bgHighlight).padding(12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(label.uppercase(), color = colors.textMuted, fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.height(4.dp))
        Text(value, color = colors.textPrimary, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
    }
}

@Composable
private fun LadderRow(type: String, price: Double, dist: String, strength: String, color: Color, colors: AppColors) {
    Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Box(Modifier.size(10.dp).clip(RoundedCornerShape(5.dp)).background(color))
        Column(Modifier.weight(1f)) {
            Text(type.uppercase(), color = color, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
            Text("$" + formatInt(price), color = colors.textPrimary, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
        }
        Column(horizontalAlignment = Alignment.End) {
            Text(dist, color = color, fontSize = 14.sp, fontWeight = FontWeight.Bold)
            Text(strength, color = colors.textMuted, fontSize = 10.sp)
        }
    }
}

@Composable
private fun SignalCard(signal: Indicators.TradingSignal, colors: AppColors) {
    val accent = when (signal.type) {
        "strong_buy", "buy" -> colors.green
        "sell", "strong_sell" -> colors.red
        else -> colors.gold
    }
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(colors.bgSurface)
            .border(2.dp, accent.copy(alpha = 0.21f), RoundedCornerShape(18.dp)).padding(16.dp),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Row(
                Modifier.clip(RoundedCornerShape(20.dp)).background(accent.copy(alpha = 0.10f)).padding(horizontal = 12.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                val icon = when (signal.type) {
                    "strong_buy", "buy" -> Icons.Filled.ArrowUpward
                    "sell", "strong_sell" -> Icons.Filled.ArrowDownward
                    else -> Icons.Filled.Remove
                }
                Icon(icon, null, tint = accent, modifier = Modifier.size(14.dp))
                Text(signal.label, color = accent, fontSize = 14.sp, fontWeight = FontWeight.Bold)
            }
            Box(Modifier.clip(RoundedCornerShape(8.dp)).background(colors.bgHighlight).border(1.dp, colors.borderLight, RoundedCornerShape(8.dp)).padding(horizontal = 10.dp, vertical = 4.dp)) {
                Text(if (signal.forBuyers) "OPTION BUYER" else "OPTION SELLER", color = colors.textSecondary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
            }
        }
        Spacer(Modifier.height(12.dp))
        Text(signal.description, color = colors.textSecondary, fontSize = 14.sp, lineHeight = 20.sp)
        Spacer(Modifier.height(16.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("Signal Confidence", color = colors.textMuted, fontSize = 13.sp)
            Text("${signal.confidence}%", color = accent, fontSize = 16.sp, fontWeight = FontWeight.ExtraBold)
        }
        Spacer(Modifier.height(8.dp))
        Box(Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(3.dp)).background(colors.bgHighlight)) {
            Box(Modifier.fillMaxWidth((signal.confidence / 100f).coerceIn(0f, 1f)).height(6.dp).background(accent))
        }
        Spacer(Modifier.height(12.dp))
        Column(Modifier.fillMaxWidth().border(0.dp, Color.Transparent)) {
            Text("KEY FACTORS", color = colors.textMuted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 0.5.sp)
            Spacer(Modifier.height(8.dp))
            signal.reasons.forEach { r ->
                Row(Modifier.padding(bottom = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Box(Modifier.padding(top = 6.dp).size(6.dp).clip(RoundedCornerShape(3.dp)).background(accent.copy(alpha = 0.4f)))
                    Text(r, color = colors.textPrimary, fontSize = 13.sp, lineHeight = 18.sp)
                }
            }
        }
    }
}
