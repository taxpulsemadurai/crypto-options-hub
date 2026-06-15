package com.rork.optionflow.data

import kotlinx.serialization.Serializable

// ─── Market data ─────────────────────────────────────────────────

@Serializable
data class CoinMarketData(
    val id: String,
    val symbol: String,
    val name: String,
    val currentPrice: Double,
    val totalVolume: Double,
    val high24h: Double,
    val low24h: Double,
    val priceChange24h: Double,
    val priceChangePercentage24h: Double,
    val sparkline: List<Double>,
)

@Serializable
data class OHLCVData(
    val timestamp: Long,
    val open: Double,
    val high: Double,
    val low: Double,
    val close: Double,
)

// ─── Options data (adapted from Binance/Deribit) ──────────────────

@Serializable
data class OptionInstrument(
    val instrumentName: String,
    val expirationTimestamp: Long,
    val strike: Double,
    val optionType: String, // "call" | "put"
    val isActive: Boolean,
)

@Serializable
data class OptionSummary(
    val instrumentName: String,
    val openInterest: Double = 0.0,
    val last: Double = 0.0,
    val markPrice: Double = 0.0,
    val bidPrice: Double = 0.0,
    val askPrice: Double = 0.0,
    val volume: Double = 0.0,
    val changePrice: Double = 0.0,
    val markIv: Double? = null,
)

enum class Currency { BTC, ETH }
enum class OptionType { CALL, PUT }
enum class OrderSide { BUY, SELL }
enum class OrderKind { MARKET, LIMIT, STOP }
