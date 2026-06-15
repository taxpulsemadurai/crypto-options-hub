package com.rork.optionflow.data

import android.content.Context
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

@Serializable
data class PaperPosition(
    val id: String,
    val currency: String,
    val instrumentName: String,
    val strike: Double,
    val optionType: String,
    val side: String, // buy | sell
    val expiryTimestamp: Long,
    val expiryLabel: String,
    val entryPrice: Double,
    val quantity: Double,
    val openedAt: Long,
    val currentMarkPrice: Double? = null,
)

@Serializable
data class PendingOrder(
    val id: String,
    val currency: String,
    val instrumentName: String,
    val strike: Double,
    val optionType: String,
    val side: String,
    val orderKind: String, // limit | stop
    val triggerPrice: Double,
    val expiryTimestamp: Long,
    val expiryLabel: String,
    val quantity: Double,
    val createdAt: Long,
)

@Serializable
data class PaperState(
    val balance: Double = 100_000.0,
    val positions: List<PaperPosition> = emptyList(),
    val pendingOrders: List<PendingOrder> = emptyList(),
)

data class PlaceOrderParams(
    val currency: Currency,
    val instrumentName: String,
    val strike: Double,
    val optionType: OptionType,
    val side: OrderSide,
    val orderKind: OrderKind,
    val expiryTimestamp: Long,
    val expiryLabel: String,
    val price: Double,
    val triggerPrice: Double?,
    val quantity: Double,
)

object PaperTradingRepository {
    private const val PREFS = "paper_trading_prefs"
    private const val KEY = "paper_trading_state_v2"
    const val INITIAL_BALANCE = 100_000.0

    private val json = Json { ignoreUnknownKeys = true }

    fun load(context: Context): PaperState {
        val raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null)
            ?: return PaperState()
        return runCatching { json.decodeFromString<PaperState>(raw) }.getOrDefault(PaperState())
    }

    fun save(context: Context, state: PaperState) {
        runCatching {
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putString(KEY, json.encodeToString(state)).apply()
        }
    }

    fun positionPnl(pos: PaperPosition, currentPrice: Double): Double {
        val diff = currentPrice - pos.entryPrice
        val signed = if (pos.side == "buy") diff else -diff
        return signed * pos.quantity
    }
}
