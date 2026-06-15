package com.rork.optionflow.data

import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.engine.android.Android
import io.ktor.client.plugins.HttpTimeout
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.request.get
import io.ktor.client.statement.bodyAsText
import io.ktor.serialization.kotlinx.json.json
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/**
 * Live market + options data service.
 * - Binance spot for BTC/ETH market data & klines
 * - Deribit for the options chain (Binance European Options EAPI was shut down)
 */
object ApiService {
    private const val BINANCE_BASE = "https://api.binance.com/api/v3"
    private const val DERIBIT_BASE = "https://www.deribit.com/api/v2/public"

    private val json = Json { ignoreUnknownKeys = true; isLenient = true }

    private val client = HttpClient(Android) {
        install(ContentNegotiation) { json(json) }
        install(HttpTimeout) {
            requestTimeoutMillis = 12_000
            connectTimeoutMillis = 10_000
        }
    }

    // ─── In-memory cache ─────────────────────────────────────────
    private data class CacheEntry(val data: Any, val timestamp: Long)
    private val cache = HashMap<String, CacheEntry>()

    @Suppress("UNCHECKED_CAST")
    private fun <T> cached(key: String, ttl: Long): T? {
        val entry = cache[key] ?: return null
        return if (System.currentTimeMillis() - entry.timestamp < ttl) entry.data as T else null
    }

    private fun put(key: String, data: Any) {
        cache[key] = CacheEntry(data, System.currentTimeMillis())
    }

    private suspend fun getText(url: String): String = client.get(url).bodyAsText()

    private fun parseArray(text: String): JsonArray = json.parseToJsonElement(text).jsonArray
    private fun parseObject(text: String): JsonObject = json.parseToJsonElement(text).jsonObject

    private fun JsonObject.dbl(key: String): Double =
        this[key]?.jsonPrimitive?.content?.toDoubleOrNull() ?: 0.0

    private fun JsonObject.str(key: String): String =
        this[key]?.jsonPrimitive?.content ?: ""

    private fun JsonObject.lng(key: String): Long =
        this[key]?.jsonPrimitive?.content?.toLongOrNull() ?: 0L

    private data class CoinConfig(val id: String, val name: String, val binanceSymbol: String, val rank: Int)

    private val coins = mapOf(
        "bitcoin" to CoinConfig("bitcoin", "Bitcoin", "BTCUSDT", 1),
        "ethereum" to CoinConfig("ethereum", "Ethereum", "ETHUSDT", 2),
    )

    // ─── Market data ─────────────────────────────────────────────

    suspend fun fetchMarketData(coinIds: List<String>): List<CoinMarketData> = coroutineScope {
        coinIds.mapNotNull { coins[it] }.map { cfg ->
            async { runCatching { fetchSingleCoin(cfg) }.getOrNull() }
        }.mapNotNull { it.await() }
    }

    private suspend fun fetchSingleCoin(cfg: CoinConfig): CoinMarketData = coroutineScope {
        val tickerKey = "ticker_${cfg.binanceSymbol}"
        val tickerDeferred = async {
            cached<JsonObject>(tickerKey, 15_000)?.let { return@async it }
            val obj = parseObject(getText("$BINANCE_BASE/ticker/24hr?symbol=${cfg.binanceSymbol}"))
            put(tickerKey, obj); obj
        }
        val sparkDeferred = async { fetchKLines7d(cfg.binanceSymbol) }

        val t = tickerDeferred.await()
        CoinMarketData(
            id = cfg.id,
            symbol = if (cfg.id == "bitcoin") "btc" else "eth",
            name = cfg.name,
            currentPrice = t.dbl("lastPrice"),
            totalVolume = t.dbl("quoteVolume"),
            high24h = t.dbl("highPrice"),
            low24h = t.dbl("lowPrice"),
            priceChange24h = t.dbl("priceChange"),
            priceChangePercentage24h = t.dbl("priceChangePercent"),
            sparkline = sparkDeferred.await(),
        )
    }

    private suspend fun fetchKLines7d(symbol: String): List<Double> {
        val key = "klines_7d_$symbol"
        cached<List<Double>>(key, 120_000)?.let { return it }
        return runCatching {
            val arr = parseArray(getText("$BINANCE_BASE/klines?symbol=$symbol&interval=4h&limit=42"))
            val prices = arr.map { it.jsonArray[4].jsonPrimitive.content.toDouble() }
            put(key, prices); prices
        }.getOrDefault(emptyList())
    }

    suspend fun fetchOHLCV(coinId: String, days: Int): List<OHLCVData> {
        val cfg = coins[coinId] ?: return emptyList()
        val interval = when (days) { 1 -> "1h"; 7 -> "4h"; 30 -> "1d"; else -> "1d" }
        val limit = when { days <= 1 -> 24; days <= 7 -> 42; days <= 30 -> 30; else -> 90 }
        val key = "ohlcv_${cfg.binanceSymbol}_${interval}_$limit"
        cached<List<OHLCVData>>(key, 120_000)?.let { return it }
        return runCatching {
            val arr = parseArray(getText("$BINANCE_BASE/klines?symbol=${cfg.binanceSymbol}&interval=$interval&limit=$limit"))
            val data = arr.map {
                val k = it.jsonArray
                OHLCVData(
                    timestamp = k[0].jsonPrimitive.long(),
                    open = k[1].jsonPrimitive.content.toDouble(),
                    high = k[2].jsonPrimitive.content.toDouble(),
                    low = k[3].jsonPrimitive.content.toDouble(),
                    close = k[4].jsonPrimitive.content.toDouble(),
                )
            }
            put(key, data); data
        }.getOrDefault(emptyList())
    }

    private fun kotlinx.serialization.json.JsonPrimitive.long(): Long = content.toLongOrNull() ?: 0L

    // ─── Options instruments ─────────────────────────────────────
    // Note: Binance European Options (eapi.binance.com) was shut down.
    // We use Deribit directly as the primary options data source.

    suspend fun fetchOptionInstruments(currency: Currency): List<OptionInstrument> =
        fetchDeribitInstruments(currency)

    private suspend fun fetchDeribitInstruments(currency: Currency): List<OptionInstrument> {
        val key = "deribit_inst_${currency.name}"
        cached<List<OptionInstrument>>(key, 60_000)?.let { return it }
        val obj = parseObject(getText("$DERIBIT_BASE/get_instruments?currency=${currency.name}&kind=option&expired=false"))
        val result = obj["result"]?.jsonArray ?: JsonArray(emptyList())
        val mapped = result.map {
            val o = it.jsonObject
            OptionInstrument(
                instrumentName = o.str("instrument_name"),
                expirationTimestamp = o.lng("expiration_timestamp"),
                strike = o.dbl("strike"),
                optionType = o.str("option_type"),
                isActive = o["is_active"]?.jsonPrimitive?.content?.toBoolean() ?: true,
            )
        }
        put(key, mapped); return mapped
    }

    // ─── Options summaries ───────────────────────────────────────

    suspend fun fetchOptionSummaries(currency: Currency): List<OptionSummary> =
        fetchDeribitSummaries(currency)

    private suspend fun fetchDeribitSummaries(currency: Currency): List<OptionSummary> {
        val key = "deribit_sum_${currency.name}"
        cached<List<OptionSummary>>(key, 30_000)?.let { return it }
        val obj = parseObject(getText("$DERIBIT_BASE/get_book_summary_by_currency?currency=${currency.name}&kind=option"))
        val result = obj["result"]?.jsonArray ?: JsonArray(emptyList())
        val mapped = result.map {
            val o = it.jsonObject
            OptionSummary(
                instrumentName = o.str("instrument_name"),
                openInterest = o.dbl("open_interest"),
                last = o.dbl("last"),
                markPrice = o.dbl("mark_price"),
                bidPrice = o.dbl("bid_price"),
                askPrice = o.dbl("ask_price"),
                volume = o.dbl("volume"),
                changePrice = o.dbl("change_price"),
            )
        }
        put(key, mapped); return mapped
    }

    /** Seller (writer) initial-margin estimate per contract — mirrors Expo computeSellerMargin. */
    fun computeSellerMargin(optionType: OptionType, strike: Double, spot: Double, markPrice: Double): Double {
        if (spot <= 0) return markPrice
        val otm = if (optionType == OptionType.CALL) maxOf(strike - spot, 0.0) else maxOf(spot - strike, 0.0)
        return markPrice + maxOf(spot * 0.15 - otm, spot * 0.10)
    }
}
