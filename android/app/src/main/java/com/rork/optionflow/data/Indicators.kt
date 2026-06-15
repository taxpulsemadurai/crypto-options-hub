package com.rork.optionflow.data

import kotlin.math.abs
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

/** Technical-analysis engine mirroring the Expo `services/indicators.ts`. */
object Indicators {

    // ─── PCR ────────────────────────────────────────────────────
    data class PCRData(
        val ratio: Double,
        val totalCallOI: Double,
        val totalPutOI: Double,
        val sentiment: String, // bullish | bearish | neutral
    )

    fun calculatePCR(callOI: Double, putOI: Double): PCRData {
        if (putOI == 0.0) return PCRData(0.0, callOI, putOI, "bullish")
        val ratio = callOI / putOI
        val sentiment = when {
            ratio > 0.7 -> "bullish"
            ratio < 0.4 -> "bearish"
            else -> "neutral"
        }
        return PCRData(ratio, callOI, putOI, sentiment)
    }

    // ─── Support & Resistance ───────────────────────────────────
    data class SRLevel(
        val price: Double,
        val type: String, // support | resistance
        var strength: String, // strong | moderate | weak
        var touches: Int,
    )

    fun calculateSupportResistance(ohlcv: List<OHLCVData>, currentPrice: Double): List<SRLevel> {
        if (ohlcv.size < 20) return emptyList()
        val pivot = 14
        val levels = ArrayList<SRLevel>()
        val highs = ohlcv.map { it.high }
        val lows = ohlcv.map { it.low }

        for (i in pivot until highs.size - pivot) {
            val window = highs.subList(i - pivot, i + pivot + 1)
            val isPivotHigh = window.withIndex().all { (idx, v) -> idx == pivot || v <= highs[i] }
            if (isPivotHigh && highs[i] > currentPrice) {
                val existing = levels.find { it.type == "resistance" && abs(it.price - highs[i]) / currentPrice < 0.02 }
                if (existing != null) {
                    existing.touches++
                    existing.strength = if (existing.touches >= 3) "strong" else if (existing.touches >= 2) "moderate" else "weak"
                } else levels.add(SRLevel(highs[i], "resistance", "weak", 1))
            }
        }
        for (i in pivot until lows.size - pivot) {
            val window = lows.subList(i - pivot, i + pivot + 1)
            val isPivotLow = window.withIndex().all { (idx, v) -> idx == pivot || v >= lows[i] }
            if (isPivotLow && lows[i] < currentPrice) {
                val existing = levels.find { it.type == "support" && abs(it.price - lows[i]) / currentPrice < 0.02 }
                if (existing != null) {
                    existing.touches++
                    existing.strength = if (existing.touches >= 3) "strong" else if (existing.touches >= 2) "moderate" else "weak"
                } else levels.add(SRLevel(lows[i], "support", "weak", 1))
            }
        }
        return levels.sortedByDescending { it.price }
    }

    // ─── Open Interest ──────────────────────────────────────────
    data class StrikeOI(val strike: Double, val oi: Double)
    data class Wall(val strike: Double, val oi: Double)
    data class OIAnalysis(
        val totalOI: Double,
        val callOI: Double,
        val putOI: Double,
        val maxPain: Double,
        val callWall: Wall,
        val putWall: Wall,
    )

    fun analyzeOpenInterest(callStrikes: List<StrikeOI>, putStrikes: List<StrikeOI>): OIAnalysis {
        val totalCall = callStrikes.sumOf { it.oi }
        val totalPut = putStrikes.sumOf { it.oi }
        val callWall = callStrikes.maxByOrNull { it.oi }?.let { Wall(it.strike, it.oi) } ?: Wall(0.0, 0.0)
        val putWall = putStrikes.maxByOrNull { it.oi }?.let { Wall(it.strike, it.oi) } ?: Wall(0.0, 0.0)

        val allStrikes = (callStrikes.map { it.strike } + putStrikes.map { it.strike }).toSet()
        var maxPain = 0.0
        var minPain = Double.POSITIVE_INFINITY
        for (strike in allStrikes) {
            var pain = 0.0
            for (c in callStrikes) if (strike > c.strike) pain += (strike - c.strike) * c.oi
            for (p in putStrikes) if (strike < p.strike) pain += (p.strike - strike) * p.oi
            if (pain < minPain) { minPain = pain; maxPain = strike }
        }
        return OIAnalysis(totalCall + totalPut, totalCall, totalPut, maxPain, callWall, putWall)
    }

    // ─── Max Pain ───────────────────────────────────────────────
    data class MaxPainData(
        val maxPain: Double,
        val currentPrice: Double,
        val distancePercent: Double,
        val direction: String, // above | below | at
        val implication: String,
        val signal: String, // bullish | bearish | neutral
    )

    fun analyzeMaxPain(maxPainStrike: Double, currentPrice: Double): MaxPainData {
        val diff = maxPainStrike - currentPrice
        val pct = if (currentPrice != 0.0) diff / currentPrice * 100 else 0.0
        val absPct = abs(pct)
        val direction = if (absPct < 0.5) "at" else if (diff > 0) "above" else "below"
        val signal = when (direction) { "at" -> "neutral"; "above" -> "bullish"; else -> "bearish" }
        val implication = when (direction) {
            "above" -> if (absPct < 2) "Price likely to rise toward Max Pain — bullish expiry bias"
                else "Strong upward magnet — significant bullish pressure expected"
            "below" -> if (absPct < 2) "Price likely to dip toward Max Pain — bearish expiry bias"
                else "Strong downward magnet — significant bearish pressure expected"
            else -> "Price is at Max Pain — pin risk, expect consolidation near this level"
        }
        return MaxPainData(maxPainStrike, currentPrice, pct, direction, implication, signal)
    }

    // ─── S/R Signal ─────────────────────────────────────────────
    data class NearLevel(val price: Double, val distancePercent: Double, val strength: String)
    data class SRSignalData(
        val nearestSupport: NearLevel?,
        val nearestResistance: NearLevel?,
        val biasPercent: Double,
        val signal: String, // bullish | bearish | neutral
        val implication: String,
    )

    fun calculateSRSignal(srLevels: List<SRLevel>, currentPrice: Double): SRSignalData {
        val supports = srLevels.filter { it.type == "support" && it.price < currentPrice }.sortedByDescending { it.price }
        val resistances = srLevels.filter { it.type == "resistance" && it.price > currentPrice }.sortedBy { it.price }
        val ns = supports.firstOrNull()
        val nr = resistances.firstOrNull()

        var bias = 0.0
        if (ns != null) {
            val dist = (currentPrice - ns.price) / currentPrice * 100
            val w = if (ns.strength == "strong") 3 else if (ns.strength == "moderate") 2 else 1
            bias += max(0.0, 5 - min(5.0, dist)) * w
        }
        if (nr != null) {
            val dist = (nr.price - currentPrice) / currentPrice * 100
            val w = if (nr.strength == "strong") 3 else if (nr.strength == "moderate") 2 else 1
            bias -= max(0.0, 5 - min(5.0, dist)) * w
        }
        if (supports.size >= 3) bias += 4 else if (supports.size >= 2) bias += 2
        if (resistances.size >= 3) bias -= 4 else if (resistances.size >= 2) bias -= 2

        val biasPercent = max(-100.0, min(100.0, bias * 5))
        val signal: String
        val implication: String
        when {
            biasPercent >= 25 -> {
                signal = "bullish"
                implication = if (ns != null)
                    "Price is near strong support at $${fmt(ns.price)} (${"%.1f".format((currentPrice - ns.price) / currentPrice * 100)}% below) — favorable for long entries with a stop-loss beneath this level"
                else "Multiple support levels below — bullish structure favors buying dips"
            }
            biasPercent <= -25 -> {
                signal = "bearish"
                implication = if (nr != null)
                    "Price is approaching resistance at $${fmt(nr.price)} (${"%.1f".format((nr.price - currentPrice) / currentPrice * 100)}% above) — favorable for short entries or selling near this level"
                else "Multiple resistance levels above — bearish structure favors selling rallies"
            }
            else -> {
                signal = "neutral"
                implication = if (ns != null && nr != null)
                    "Price is range-bound between support at $${fmt(ns.price)} and resistance at $${fmt(nr.price)} — wait for a breakout"
                else "No clear S/R bias — wait for levels to develop"
            }
        }
        return SRSignalData(
            ns?.let { NearLevel(it.price, (currentPrice - it.price) / currentPrice * 100, it.strength) },
            nr?.let { NearLevel(it.price, (it.price - currentPrice) / currentPrice * 100, it.strength) },
            biasPercent, signal, implication,
        )
    }

    // ─── Implied Volatility ─────────────────────────────────────
    data class IVData(
        val currentIV: Double,
        val ivPercentile: Double,
        val ivRank: String, // low | normal | high | extreme
        val avgIV: Double,
        val implication: String,
    )

    fun calculateImpliedVolatility(ohlcv: List<OHLCVData>, currentPrice: Double): IVData {
        if (ohlcv.size < 20) return IVData(0.0, 50.0, "normal", 0.0, "Insufficient data for IV calculation")
        val closes = ohlcv.map { it.close }
        val logReturns = (1 until closes.size).map { ln(closes[it] / closes[it - 1]) }
        val mean = logReturns.average()
        val variance = logReturns.sumOf { (it - mean) * (it - mean) } / (logReturns.size - 1)
        val annualized = sqrt(variance) * sqrt(365.0)

        val ivHistory = ArrayList<Double>()
        for (i in 20 until closes.size) {
            val w = (i - 19..i).map { ln(closes[it] / closes[it - 1]) }
            val wm = w.average()
            val wv = w.sumOf { (it - wm) * (it - wm) } / (w.size - 1)
            ivHistory.add(sqrt(wv) * sqrt(365.0))
        }
        val avg = if (ivHistory.isNotEmpty()) ivHistory.average() else annualized
        val below = ivHistory.count { it < annualized }
        val percentile = if (ivHistory.isNotEmpty()) below.toDouble() / ivHistory.size * 100 else 50.0
        val rank = when {
            percentile >= 85 -> "extreme"; percentile >= 70 -> "high"; percentile >= 30 -> "normal"; else -> "low"
        }
        val implication = when (rank) {
            "extreme" -> "IV extremely elevated — option premiums expensive, favorable for sellers"
            "high" -> "IV above normal — options costly, consider credit spreads or selling strategies"
            "low" -> "IV below average — options cheap, ideal for buyers (long calls/puts)"
            else -> "IV near historical average — fairly priced options, balanced strategies"
        }
        return IVData(annualized * 100, percentile, rank, avg * 100, implication)
    }

    // ─── Trading signal ─────────────────────────────────────────
    enum class TimeframeGroup { SCALP, INTRADAY, SWING }
    data class TimeframeInfo(val label: String, val group: TimeframeGroup)

    val timeframes = linkedMapOf(
        "1m" to TimeframeInfo("1m", TimeframeGroup.SCALP),
        "3m" to TimeframeInfo("3m", TimeframeGroup.SCALP),
        "5m" to TimeframeInfo("5m", TimeframeGroup.SCALP),
        "15m" to TimeframeInfo("15m", TimeframeGroup.INTRADAY),
        "30m" to TimeframeInfo("30m", TimeframeGroup.INTRADAY),
        "45m" to TimeframeInfo("45m", TimeframeGroup.INTRADAY),
        "1h" to TimeframeInfo("1h", TimeframeGroup.INTRADAY),
        "2h" to TimeframeInfo("2h", TimeframeGroup.INTRADAY),
        "3h" to TimeframeInfo("3h", TimeframeGroup.INTRADAY),
        "4h" to TimeframeInfo("4h", TimeframeGroup.INTRADAY),
        "1D" to TimeframeInfo("1D", TimeframeGroup.SWING),
        "2D" to TimeframeInfo("2D", TimeframeGroup.SWING),
    )

    data class TradingSignal(
        val type: String, // strong_buy | buy | neutral | sell | strong_sell
        val label: String,
        val description: String,
        val confidence: Int,
        val reasons: List<String>,
        val forBuyers: Boolean,
        val timeframe: String?,
    )

    fun generateBuyerSignal(
        pcr: PCRData, srLevels: List<SRLevel>, oi: OIAnalysis,
        currentPrice: Double, iv: IVData?, timeframe: String?,
    ): TradingSignal {
        val reasons = ArrayList<String>()
        var score = 50.0
        val tf = timeframe?.let { timeframes[it] }
        tf?.let { reasons.add("Analysis for ${it.label} timeframe — ${groupLabel(it.group)}") }

        when (pcr.sentiment) {
            "bullish" -> { score += 15; reasons.add("PCR indicates bullish sentiment — buyers dominating") }
            "bearish" -> { score -= 15; reasons.add("PCR indicates bearish sentiment — sellers dominating") }
        }
        if (iv != null) {
            if (iv.ivRank == "low") { score += 12; reasons.add("IV at ${iv.ivPercentile.toInt()}th percentile — options cheap, favorable for buyers") }
            else if (iv.ivRank == "high" || iv.ivRank == "extreme") { score -= 10; reasons.add("IV elevated (${iv.ivPercentile.toInt()}th percentile) — options expensive, buyer beware") }
        }
        val ns = srLevels.filter { it.type == "support" && it.price < currentPrice }.maxByOrNull { it.price }
        val nr = srLevels.filter { it.type == "resistance" && it.price > currentPrice }.minByOrNull { it.price }
        if (ns != null) {
            val dist = (currentPrice - ns.price) / currentPrice * 100
            if (dist < 2 && ns.strength == "strong") { score += 15; reasons.add("Strong support at $${fmt(ns.price)} (${"%.1f".format(dist)}% below)") }
            else if (dist < 5 && ns.strength != "weak") { score += 8; reasons.add("Support at $${fmt(ns.price)} — potential entry zone") }
        }
        if (nr != null) {
            val dist = (nr.price - currentPrice) / currentPrice * 100
            if (dist < 2) { score -= 10; reasons.add("Near strong resistance at $${fmt(nr.price)} — limited upside") }
        }
        if (oi.maxPain > 0) {
            val pd = (oi.maxPain - currentPrice) / currentPrice * 100
            if (pd in 0.0..5.0) { score += 10; reasons.add("Max Pain above current price ($${fmt(oi.maxPain)}) — bullish expiry bias") }
            else if (pd < 0 && pd > -5) { score -= 10; reasons.add("Max Pain below current price ($${fmt(oi.maxPain)}) — bearish expiry bias") }
        }
        if (oi.callWall.strike > currentPrice) {
            val wd = (oi.callWall.strike - currentPrice) / currentPrice * 100
            if (wd in 0.0..10.0) { score += 5; reasons.add("Call wall at $${fmt(oi.callWall.strike)} — upside target") }
        }
        if (tf?.group == TimeframeGroup.SCALP) score *= 0.85 else if (tf?.group == TimeframeGroup.SWING) score *= 1.1

        val type = signalType(score)
        val labels = mapOf(
            "strong_buy" to "Strong Buy Signal", "buy" to "Buy Signal", "neutral" to "Neutral / Wait",
            "sell" to "Sell Signal", "strong_sell" to "Strong Sell Signal",
        )
        val desc = when (type) {
            "strong_buy", "buy" -> "Favorable conditions for long call options — bullish indicators aligned"
            "strong_sell", "sell" -> "Bearish conditions — consider put options or staying sidelined"
            else -> "Mixed signals — wait for clearer market direction"
        }
        return TradingSignal(type, labels[type]!!, desc, score.coerceIn(0.0, 100.0).toInt(), reasons, true, timeframe)
    }

    fun generateSellerSignal(
        pcr: PCRData, srLevels: List<SRLevel>, oi: OIAnalysis,
        currentPrice: Double, iv: IVData?, timeframe: String?,
    ): TradingSignal {
        val reasons = ArrayList<String>()
        var score = 50.0
        val tf = timeframe?.let { timeframes[it] }
        tf?.let { reasons.add("Analysis for ${it.label} timeframe — ${groupLabel(it.group)}") }

        when (pcr.sentiment) {
            "bearish" -> { score += 15; reasons.add("High put interest — favorable for option sellers (collect premium)") }
            "bullish" -> { score -= 10; reasons.add("Call-heavy market — selling premium carries more risk") }
        }
        if (iv != null) {
            if (iv.ivRank == "high" || iv.ivRank == "extreme") { score += 15; reasons.add("IV elevated (${iv.ivPercentile.toInt()}th percentile) — expensive premiums, excellent for sellers") }
            else if (iv.ivRank == "low") { score -= 8; reasons.add("IV below average — premiums are cheap, less reward for sellers") }
        }
        val nr = srLevels.filter { it.type == "resistance" && it.price > currentPrice }.minByOrNull { it.price }
        if (nr != null && nr.strength == "strong") {
            val dist = (nr.price - currentPrice) / currentPrice * 100
            if (dist < 5) { score += 15; reasons.add("Strong resistance at $${fmt(nr.price)} — ideal for selling calls") }
        }
        if (oi.totalOI > 100_000) { score += 10; reasons.add("High open interest — ample liquidity for selling premium") }
        if (oi.maxPain > 0) {
            val pd = (oi.maxPain - currentPrice) / currentPrice * 100
            if (abs(pd) < 3) { score += 10; reasons.add("Price near Max Pain ($${fmt(oi.maxPain)}) — favorable for theta strategies") }
        }
        if (oi.putWall.strike < currentPrice) {
            val wd = (currentPrice - oi.putWall.strike) / currentPrice * 100
            if (wd in 0.0..15.0) { score += 8; reasons.add("Put wall at $${fmt(oi.putWall.strike)} — potential support for selling puts") }
        }
        if (tf?.group == TimeframeGroup.SCALP) score *= 0.85 else if (tf?.group == TimeframeGroup.SWING) score *= 1.1

        val type = signalType(score)
        val labels = mapOf(
            "strong_buy" to "Strong Sell Signal", "buy" to "Favorable to Sell", "neutral" to "Neutral / Wait",
            "sell" to "Avoid Selling", "strong_sell" to "Do Not Sell",
        )
        val descriptions = mapOf(
            "strong_buy" to "Excellent conditions for selling options — high probability of profit from premium decay",
            "buy" to "Favorable for selling premium — manage risk carefully",
            "neutral" to "Mixed conditions — selective selling only",
            "sell" to "Risk of assignment high — avoid naked selling",
            "strong_sell" to "Dangerous to sell options — high probability of being assigned",
        )
        return TradingSignal(type, labels[type]!!, descriptions[type]!!, score.coerceIn(0.0, 100.0).toInt(), reasons, false, timeframe)
    }

    private fun signalType(score: Double) = when {
        score >= 75 -> "strong_buy"; score >= 60 -> "buy"; score <= 25 -> "strong_sell"; score <= 40 -> "sell"; else -> "neutral"
    }

    private fun groupLabel(g: TimeframeGroup) = when (g) {
        TimeframeGroup.SCALP -> "scalping mode"; TimeframeGroup.INTRADAY -> "intraday trend"; TimeframeGroup.SWING -> "swing trade"
    }

    private fun fmt(v: Double): String = "%,.0f".format(v)
}
