package com.rork.optionflow.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.rork.optionflow.data.ApiService
import com.rork.optionflow.data.CoinMarketData
import com.rork.optionflow.data.Currency
import com.rork.optionflow.data.OHLCVData
import com.rork.optionflow.data.OptionInstrument
import com.rork.optionflow.data.OptionSummary
import com.rork.optionflow.data.OptionType
import com.rork.optionflow.data.OrderKind
import com.rork.optionflow.data.OrderSide
import com.rork.optionflow.data.PaperPosition
import com.rork.optionflow.data.PaperState
import com.rork.optionflow.data.PaperTradingRepository
import com.rork.optionflow.data.PendingOrder
import com.rork.optionflow.data.PlaceOrderParams
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import java.util.UUID
import kotlin.math.abs

// ─── UI state ─────────────────────────────────────────────────────

data class MarketState(
    val coins: List<CoinMarketData> = emptyList(),
    val isLoading: Boolean = true,
    val isRefreshing: Boolean = false,
    val isError: Boolean = false,
)

data class OptionsState(
    val instruments: List<OptionInstrument> = emptyList(),
    val summaries: List<OptionSummary> = emptyList(),
    val isLoading: Boolean = true,
    val isRefreshing: Boolean = false,
    val isError: Boolean = false,
)

enum class ThemeMode { LIGHT, DARK }

enum class PlanTier { NONE, FREE_TRIAL, MONTHLY, YEARLY }

data class SubscriptionState(
    val tier: PlanTier = PlanTier.NONE,
    val isTrialing: Boolean = false,
    val trialStartedAt: Long? = null,
    val expiresAt: Long? = null,
)

/** Shared application state, hoisted at the activity level. */
class AppViewModel(app: Application) : AndroidViewModel(app) {
    private val ctx get() = getApplication<Application>()

    // ─── Theme ───────────────────────────────────────────────────
    private val themePrefs = ctx.getSharedPreferences("theme_prefs", Application.MODE_PRIVATE)
    private val _theme = MutableStateFlow(
        if (themePrefs.getString("theme_mode", "light") == "dark") ThemeMode.DARK else ThemeMode.LIGHT
    )
    val theme: StateFlow<ThemeMode> = _theme.asStateFlow()

    fun toggleTheme() {
        val next = if (_theme.value == ThemeMode.LIGHT) ThemeMode.DARK else ThemeMode.LIGHT
        _theme.value = next
        themePrefs.edit().putString("theme_mode", if (next == ThemeMode.DARK) "dark" else "light").apply()
    }

    // ─── Subscription ────────────────────────────────────────────
    private val subPrefs = ctx.getSharedPreferences("subscription_prefs", Application.MODE_PRIVATE)
    private val trialDurationMs = 24L * 60 * 60 * 1000
    private val _subscription = MutableStateFlow(loadSubscription())
    val subscription: StateFlow<SubscriptionState> = _subscription.asStateFlow()

    private fun loadSubscription(): SubscriptionState {
        val tier = runCatching { PlanTier.valueOf(subPrefs.getString("tier", "NONE")!!) }.getOrDefault(PlanTier.NONE)
        val trialStart = subPrefs.getLong("trial_started", -1L).takeIf { it > 0 }
        val expires = subPrefs.getLong("expires_at", -1L).takeIf { it > 0 }
        val isTrialing = subPrefs.getBoolean("is_trialing", false)
        // Expiry checks
        if (isTrialing && trialStart != null && System.currentTimeMillis() - trialStart >= trialDurationMs) return SubscriptionState()
        if (expires != null && expires < System.currentTimeMillis() && tier != PlanTier.FREE_TRIAL) return SubscriptionState()
        return SubscriptionState(tier, isTrialing, trialStart, expires)
    }

    private fun persistSubscription(s: SubscriptionState) {
        subPrefs.edit().apply {
            putString("tier", s.tier.name)
            putBoolean("is_trialing", s.isTrialing)
            putLong("trial_started", s.trialStartedAt ?: -1L)
            putLong("expires_at", s.expiresAt ?: -1L)
        }.apply()
    }

    val isSubscribed: Boolean get() = _subscription.value.tier == PlanTier.MONTHLY || _subscription.value.tier == PlanTier.YEARLY
    val isTrialing: Boolean get() = _subscription.value.isTrialing
    val daysLeftInTrial: Int
        get() {
            val s = _subscription.value
            if (!s.isTrialing || s.trialStartedAt == null) return 0
            val remaining = trialDurationMs - (System.currentTimeMillis() - s.trialStartedAt)
            return maxOf(0, Math.ceil(remaining / (24.0 * 60 * 60 * 1000)).toInt())
        }

    fun startFreeTrial() {
        val s = SubscriptionState(PlanTier.FREE_TRIAL, true, System.currentTimeMillis(), null)
        _subscription.value = s; persistSubscription(s)
    }

    fun subscribe(plan: PlanTier) {
        val duration = if (plan == PlanTier.MONTHLY) 30L else 365L
        val expires = System.currentTimeMillis() + duration * 24 * 60 * 60 * 1000
        val s = SubscriptionState(plan, false, null, expires)
        _subscription.value = s; persistSubscription(s)
    }

    fun cancelSubscription() {
        val s = SubscriptionState()
        _subscription.value = s; persistSubscription(s)
    }

    // ─── Market data ─────────────────────────────────────────────
    private val _market = MutableStateFlow(MarketState())
    val market: StateFlow<MarketState> = _market.asStateFlow()

    private val _ohlcv = MutableStateFlow<Map<String, List<OHLCVData>>>(emptyMap())
    val ohlcv: StateFlow<Map<String, List<OHLCVData>>> = _ohlcv.asStateFlow()

    fun loadMarket(refresh: Boolean = false) {
        viewModelScope.launch {
            _market.value = _market.value.copy(isRefreshing = refresh, isError = false)
            runCatching { ApiService.fetchMarketData(listOf("bitcoin", "ethereum")) }
                .onSuccess { coins ->
                    _market.value = MarketState(coins = coins, isLoading = false, isRefreshing = false, isError = coins.isEmpty())
                }
                .onFailure {
                    _market.value = _market.value.copy(isLoading = false, isRefreshing = false, isError = true)
                }
        }
    }

    fun loadOHLCV(coinId: String, days: Int = 7) {
        viewModelScope.launch {
            runCatching { ApiService.fetchOHLCV(coinId, days) }.onSuccess {
                _ohlcv.value = _ohlcv.value.toMutableMap().apply { put(coinId, it) }
            }
        }
    }

    // ─── Options data (per currency) ─────────────────────────────
    private val _optionsBtc = MutableStateFlow(OptionsState())
    private val _optionsEth = MutableStateFlow(OptionsState())
    fun options(currency: Currency): StateFlow<OptionsState> =
        if (currency == Currency.BTC) _optionsBtc.asStateFlow() else _optionsEth.asStateFlow()

    fun loadOptions(currency: Currency, refresh: Boolean = false) {
        val flow = if (currency == Currency.BTC) _optionsBtc else _optionsEth
        viewModelScope.launch {
            flow.value = flow.value.copy(isRefreshing = refresh, isError = false)
            val inst = runCatching { ApiService.fetchOptionInstruments(currency) }.getOrDefault(emptyList())
            val sum = runCatching { ApiService.fetchOptionSummaries(currency) }.getOrDefault(emptyList())
            val hasError = inst.isEmpty() && sum.isEmpty() && flow.value.instruments.isEmpty()
            flow.value = OptionsState(inst, sum, isLoading = false, isRefreshing = false, isError = hasError)
            // Refresh marks for open positions
            updateMarkPrices(sum)
        }
    }

    // ─── Paper trading ───────────────────────────────────────────
    private val _paper = MutableStateFlow(PaperTradingRepository.load(ctx))
    val paper: StateFlow<PaperState> = _paper.asStateFlow()

    val portfolioValue: Double
        get() = _paper.value.positions.sumOf { (it.currentMarkPrice ?: it.entryPrice) * it.quantity }
    val totalPnl: Double
        get() = _paper.value.positions.sumOf { PaperTradingRepository.positionPnl(it, it.currentMarkPrice ?: it.entryPrice) }

    private fun persistPaper(s: PaperState) {
        _paper.value = s
        PaperTradingRepository.save(ctx, s)
    }

    private fun genId() = "${System.currentTimeMillis()}_${UUID.randomUUID().toString().take(6)}"

    fun placeOrder(p: PlaceOrderParams): Pair<Boolean, String> {
        val prev = _paper.value
        val required = p.price * p.quantity
        if (prev.balance < required) return false to "Insufficient balance to place this order."

        if (p.orderKind == OrderKind.MARKET) {
            val pos = PaperPosition(
                id = genId(), currency = p.currency.name, instrumentName = p.instrumentName,
                strike = p.strike, optionType = p.optionType.name.lowercase(),
                side = p.side.name.lowercase(), expiryTimestamp = p.expiryTimestamp,
                expiryLabel = p.expiryLabel, entryPrice = p.price, quantity = p.quantity,
                openedAt = System.currentTimeMillis(), currentMarkPrice = p.price,
            )
            persistPaper(prev.copy(balance = prev.balance - required, positions = listOf(pos) + prev.positions))
            return true to "Market order filled instantly."
        }

        val order = PendingOrder(
            id = genId(), currency = p.currency.name, instrumentName = p.instrumentName,
            strike = p.strike, optionType = p.optionType.name.lowercase(), side = p.side.name.lowercase(),
            orderKind = p.orderKind.name.lowercase(), triggerPrice = p.triggerPrice ?: p.price,
            expiryTimestamp = p.expiryTimestamp, expiryLabel = p.expiryLabel, quantity = p.quantity,
            createdAt = System.currentTimeMillis(),
        )
        persistPaper(prev.copy(pendingOrders = listOf(order) + prev.pendingOrders))
        return true to (if (p.orderKind == OrderKind.LIMIT)
            "Limit order placed — fills when price reaches your limit."
        else "Stop order placed — triggers when price crosses your stop.")
    }

    fun closePosition(id: String) {
        val prev = _paper.value
        val pos = prev.positions.find { it.id == id } ?: return
        val exit = pos.currentMarkPrice ?: pos.entryPrice
        val pnl = PaperTradingRepository.positionPnl(pos, exit)
        val released = pos.entryPrice * pos.quantity + pnl
        persistPaper(prev.copy(balance = prev.balance + released, positions = prev.positions.filter { it.id != id }))
    }

    fun cancelOrder(id: String) {
        val prev = _paper.value
        persistPaper(prev.copy(pendingOrders = prev.pendingOrders.filter { it.id != id }))
    }

    fun resetPortfolio() {
        persistPaper(PaperState(balance = PaperTradingRepository.INITIAL_BALANCE))
    }

    private fun updateMarkPrices(summaries: List<OptionSummary>) {
        if (summaries.isEmpty()) return
        val marks = summaries.filter { it.markPrice > 0 }.associate { it.instrumentName to it.markPrice }
        val prev = _paper.value
        var changed = false

        val updatedPositions = prev.positions.map { p ->
            val mark = marks[p.instrumentName]
            if (mark != null && mark != p.currentMarkPrice) { changed = true; p.copy(currentMarkPrice = mark) } else p
        }

        val stillPending = ArrayList<PendingOrder>()
        val newPositions = ArrayList<PaperPosition>()
        var balance = prev.balance

        for (order in prev.pendingOrders) {
            val mark = marks[order.instrumentName]
            if (mark == null) { stillPending.add(order); continue }
            val triggered = if (order.orderKind == "limit") {
                if (order.side == "buy") mark <= order.triggerPrice else mark >= order.triggerPrice
            } else {
                if (order.side == "buy") mark >= order.triggerPrice else mark <= order.triggerPrice
            }
            if (!triggered) { stillPending.add(order); continue }
            val required = mark * order.quantity
            if (balance < required) { stillPending.add(order); continue }
            balance -= required; changed = true
            newPositions.add(
                PaperPosition(
                    id = genId(), currency = order.currency, instrumentName = order.instrumentName,
                    strike = order.strike, optionType = order.optionType, side = order.side,
                    expiryTimestamp = order.expiryTimestamp, expiryLabel = order.expiryLabel,
                    entryPrice = mark, quantity = order.quantity, openedAt = System.currentTimeMillis(),
                    currentMarkPrice = mark,
                )
            )
        }

        if (!changed) return
        persistPaper(prev.copy(balance = balance, positions = newPositions + updatedPositions, pendingOrders = stillPending))
    }

    fun spotPrice(currency: Currency): Double {
        val id = if (currency == Currency.BTC) "bitcoin" else "ethereum"
        return _market.value.coins.find { it.id == id }?.currentPrice ?: 0.0
    }

    init {
        loadMarket()
        loadOHLCV("bitcoin"); loadOHLCV("ethereum")
        loadOptions(Currency.BTC); loadOptions(Currency.ETH)
    }
}
