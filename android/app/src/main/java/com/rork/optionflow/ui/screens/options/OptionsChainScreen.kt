package com.rork.optionflow.ui.screens.options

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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.TrendingDown
import androidx.compose.material.icons.automirrored.filled.TrendingUp
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.WorkOutline
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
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
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.rork.optionflow.data.Currency
import com.rork.optionflow.data.OptionInstrument
import com.rork.optionflow.data.OptionSummary
import com.rork.optionflow.data.OptionType
import com.rork.optionflow.ui.AppViewModel
import com.rork.optionflow.ui.components.OrderDraft
import com.rork.optionflow.ui.components.OrderModal
import com.rork.optionflow.ui.components.Shimmer
import com.rork.optionflow.ui.components.clickableCard
import com.rork.optionflow.ui.components.formatInt
import com.rork.optionflow.ui.theme.AppColors
import com.rork.optionflow.ui.theme.appColors
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.ceil

private data class ExpiryGroup(val timestamp: Long, val label: String, val days: Long, val instruments: List<OptionInstrument>)
private data class ChainRow(val strike: Double, val call: OptionInstrument?, val put: OptionInstrument?, val callSummary: OptionSummary?, val putSummary: OptionSummary?)

@OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)
@Composable
fun OptionsChainScreen(vm: AppViewModel, nav: NavHostController) {
    val colors = appColors
    var selectedCoin by remember { mutableStateOf(Currency.BTC) }
    var selectedExpiry by remember { mutableStateOf<Long?>(null) }
    var orderDraft by remember { mutableStateOf<OrderDraft?>(null) }
    var showReset by remember { mutableStateOf(false) }

    val options by vm.options(selectedCoin).collectAsState()
    val paper by vm.paper.collectAsState()
    val spot = vm.spotPrice(selectedCoin)

    val expiryGroups = remember(options.instruments) {
        groupByExpiry(options.instruments)
    }
    val activeExpiry = selectedExpiry ?: expiryGroups.firstOrNull()?.timestamp
    val activeGroup = expiryGroups.find { it.timestamp == activeExpiry }
    val chain = remember(activeGroup, options.summaries) {
        if (activeGroup == null) emptyList() else buildChain(activeGroup.instruments, options.summaries)
    }

    val totalEquity = paper.balance + vm.portfolioValue
    val totalPnl = vm.totalPnl

    PullToRefreshBox(
        isRefreshing = options.isRefreshing,
        onRefresh = { vm.loadOptions(selectedCoin, refresh = true) },
        modifier = Modifier.background(colors.bg),
    ) {
        Column(
            Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            // Portfolio summary
            Column(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(colors.bgSurface)
                    .border(2.dp, colors.borderProminent, RoundedCornerShape(18.dp)).padding(16.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Filled.AccountBalanceWallet, null, tint = colors.primary, modifier = Modifier.size(18.dp))
                    Text("Paper Trading", color = colors.primary, fontSize = 15.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                    Icon(Icons.Filled.Refresh, "Reset", tint = colors.textMuted, modifier = Modifier.size(16.dp).clickableCard { showReset = true })
                }
                Spacer(Modifier.height(14.dp))
                Row(Modifier.fillMaxWidth()) {
                    PortfolioItem("Balance", "$" + formatInt(paper.balance), colors, Modifier.weight(1f))
                    Divider(colors)
                    PortfolioItem("Positions", "$" + formatInt(vm.portfolioValue), colors, Modifier.weight(1f))
                    Divider(colors)
                    PortfolioItem("Equity", "$" + formatInt(totalEquity), colors, Modifier.weight(1f))
                }
                Spacer(Modifier.height(12.dp))
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp))
                        .background((if (totalPnl >= 0) colors.green else colors.red).copy(alpha = 0.12f)).padding(vertical = 8.dp),
                    horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(if (totalPnl >= 0) Icons.AutoMirrored.Filled.TrendingUp else Icons.AutoMirrored.Filled.TrendingDown, null, tint = if (totalPnl >= 0) colors.green else colors.red, modifier = Modifier.size(13.dp))
                    Spacer(Modifier.width(6.dp))
                    Text((if (totalPnl >= 0) "+" else "") + "$" + "%.2f".format(totalPnl), color = if (totalPnl >= 0) colors.green else colors.red, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.width(6.dp))
                    Text("Unrealized P&L", color = if (totalPnl >= 0) colors.green else colors.red, fontSize = 11.sp)
                }
            }

            // Coin selector
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Currency.entries.forEach { c ->
                    val active = selectedCoin == c
                    Box(
                        Modifier.weight(1f).clip(RoundedCornerShape(12.dp))
                            .background(if (active) colors.primary.copy(alpha = 0.06f) else colors.bgSurface)
                            .border(1.dp, if (active) colors.primary.copy(alpha = 0.19f) else colors.borderLight, RoundedCornerShape(12.dp))
                            .clickableCard { selectedCoin = c; selectedExpiry = null }.padding(vertical = 12.dp),
                        contentAlignment = Alignment.Center,
                    ) { Text("${c.name} Options", color = if (active) colors.primary else colors.textSecondary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold) }
                }
            }

            // Expiry selector
            if (expiryGroups.isNotEmpty()) {
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    expiryGroups.forEach { group ->
                        val active = group.timestamp == activeExpiry
                        Column(
                            Modifier.clip(RoundedCornerShape(12.dp))
                                .background(if (active) colors.primary else colors.bgSurface)
                                .border(1.dp, if (active) colors.primary else colors.borderLight, RoundedCornerShape(12.dp))
                                .clickableCard { selectedExpiry = group.timestamp }.padding(horizontal = 14.dp, vertical = 10.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            Text(group.label, color = if (active) colors.textInverse else colors.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                            Text("${group.days}d", color = if (active) colors.textInverse.copy(alpha = 0.8f) else colors.textMuted, fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }

            // Chain
            if (options.isLoading && chain.isEmpty() && !options.isError) {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    repeat(8) { Shimmer(Modifier.fillMaxWidth().height(56.dp), 8) }
                }
            } else if (options.isError && chain.isEmpty()) {
                ErrorCard(onRetry = { vm.loadOptions(selectedCoin, refresh = true) })
            } else if (chain.isNotEmpty()) {
                Column(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(colors.bgSurface)
                        .border(1.dp, colors.borderLight, RoundedCornerShape(16.dp)),
                ) {
                    Row(Modifier.fillMaxWidth().border(0.dp, Color.Transparent).padding(horizontal = 10.dp, vertical = 12.dp)) {
                        Text("CALLS", color = colors.textMuted, fontSize = 11.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                        Text("STRIKE", color = colors.textPrimary, fontSize = 11.sp, fontWeight = FontWeight.Bold, modifier = Modifier.width(90.dp), textAlign = TextAlign.Center)
                        Text("PUTS", color = colors.textMuted, fontSize = 11.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f), textAlign = TextAlign.End)
                    }
                    chain.forEach { row ->
                        Row(Modifier.fillMaxWidth().border(0.dp, Color.Transparent), verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.weight(1f)) {
                                if (row.call != null) OptionCell(row.call, row.callSummary, OptionType.CALL, selectedCoin, row.strike, activeExpiry ?: 0, activeGroup?.label ?: "", spot, colors) { orderDraft = it }
                                else EmptyCell(colors)
                            }
                            Box(Modifier.width(90.dp).heightIn(min = 92.dp).border(1.dp, colors.borderLight), contentAlignment = Alignment.Center) {
                                Text("$" + formatInt(row.strike), color = colors.textPrimary, fontSize = 15.sp, fontWeight = FontWeight.ExtraBold)
                            }
                            Box(Modifier.weight(1f)) {
                                if (row.put != null) OptionCell(row.put, row.putSummary, OptionType.PUT, selectedCoin, row.strike, activeExpiry ?: 0, activeGroup?.label ?: "", spot, colors) { orderDraft = it }
                                else EmptyCell(colors)
                            }
                        }
                    }
                }
            } else {
                Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(colors.bgSurface).border(1.dp, colors.borderLight, RoundedCornerShape(14.dp)).padding(40.dp), contentAlignment = Alignment.Center) {
                    Text("No options data available for this expiry", color = colors.textMuted, fontSize = 14.sp)
                }
            }

            // Positions link
            if (paper.positions.isNotEmpty() || paper.pendingOrders.isNotEmpty()) {
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(colors.bgSurface)
                        .border(2.dp, colors.borderProminent, RoundedCornerShape(16.dp))
                        .clickableCard { nav.navigate("positions") }.padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Box(Modifier.size(38.dp).clip(RoundedCornerShape(12.dp)).background(colors.primary.copy(alpha = 0.08f)), contentAlignment = Alignment.Center) {
                        Icon(Icons.Filled.WorkOutline, null, tint = colors.primary, modifier = Modifier.size(18.dp))
                    }
                    Column(Modifier.weight(1f)) {
                        Text("View Positions", color = colors.textPrimary, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                        Text("${paper.positions.size} open · ${paper.pendingOrders.size} pending", color = colors.textMuted, fontSize = 12.sp)
                    }
                    Icon(Icons.Filled.ChevronRight, null, tint = colors.textMuted, modifier = Modifier.size(20.dp))
                }
            }
            Spacer(Modifier.height(32.dp))
        }
    }

    orderDraft?.let { draft ->
        OrderModal(
            draft = draft,
            balance = paper.balance,
            onClose = { orderDraft = null },
            onSubmit = { params ->
                val res = vm.placeOrder(params)
                if (res.first) nav.navigate("positions")
                res
            },
        )
    }

    if (showReset) {
        AlertDialog(
            onDismissRequest = { showReset = false },
            title = { Text("Reset Portfolio") },
            text = { Text("Reset your paper trading balance to $100,000 and clear all positions?") },
            confirmButton = { TextButton(onClick = { vm.resetPortfolio(); showReset = false }) { Text("Reset", color = colors.red) } },
            dismissButton = { TextButton(onClick = { showReset = false }) { Text("Cancel") } },
            containerColor = colors.bgSurface,
        )
    }
}

@Composable
private fun PortfolioItem(label: String, value: String, colors: AppColors, modifier: Modifier) {
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        Text(label.uppercase(), color = colors.textMuted, fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.height(4.dp))
        Text(value, color = colors.textPrimary, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
    }
}

@Composable
private fun Divider(colors: AppColors) = Box(Modifier.width(1.dp).height(40.dp).background(colors.borderLight))

@Composable
private fun EmptyCell(colors: AppColors) {
    Box(Modifier.fillMaxWidth().heightIn(min = 92.dp), contentAlignment = Alignment.Center) {
        Text("--", color = colors.textMuted, fontSize = 12.sp)
    }
}

@Composable
private fun OptionCell(
    instrument: OptionInstrument, summary: OptionSummary?, type: OptionType, currency: Currency,
    strike: Double, expiryTs: Long, expiryLabel: String, spot: Double, colors: AppColors,
    onSelect: (OrderDraft) -> Unit,
) {
    val bid = summary?.bidPrice ?: 0.0
    val ask = summary?.askPrice ?: 0.0
    val last = summary?.last ?: 0.0
    val mark = summary?.markPrice ?: 0.0
    val iv = summary?.markIv
    val hasData = bid > 0 || ask > 0 || mark > 0
    if (!hasData) { EmptyCell(colors); return }

    val typeColor = if (type == OptionType.CALL) colors.green else colors.red
    Column(
        Modifier.padding(5.dp).clip(RoundedCornerShape(10.dp))
            .background(typeColor.copy(alpha = 0.03f))
            .border(1.dp, typeColor.copy(alpha = 0.13f), RoundedCornerShape(10.dp))
            .clickableCard {
                onSelect(OrderDraft(currency, instrument.instrumentName, strike, type, expiryTs, expiryLabel, bid, ask, mark, spot))
            }
            .padding(horizontal = 8.dp, vertical = 6.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        PriceLine("Bid", "%.2f".format(bid), colors.textPrimary, colors)
        PriceLine("Ask", "%.2f".format(ask), colors.textPrimary, colors)
        PriceLine(if (iv != null) "IV" else "Last", if (iv != null) "${(iv * 100).toInt()}%" else "%.2f".format(last), colors.textSecondary, colors)
        Spacer(Modifier.height(4.dp))
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(8.dp)).background(typeColor.copy(alpha = 0.10f)).padding(vertical = 6.dp),
            horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically,
        ) {
            Text("TRADE", color = typeColor, fontSize = 10.sp, fontWeight = FontWeight.Bold)
            Icon(Icons.Filled.ChevronRight, null, tint = typeColor, modifier = Modifier.size(11.dp))
        }
    }
}

@Composable
private fun PriceLine(label: String, value: String, valueColor: Color, colors: AppColors) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label.uppercase(), color = colors.textMuted, fontSize = 9.sp, fontWeight = FontWeight.SemiBold)
        Text(value, color = valueColor, fontSize = 12.sp, fontWeight = FontWeight.Bold)
    }
}

private fun groupByExpiry(instruments: List<OptionInstrument>): List<ExpiryGroup> {
    val map = HashMap<Long, MutableList<OptionInstrument>>()
    for (inst in instruments) {
        if (!inst.isActive) continue
        map.getOrPut(inst.expirationTimestamp) { ArrayList() }.add(inst)
    }
    val now = System.currentTimeMillis()
    val fmt = SimpleDateFormat("MMM d, yyyy", Locale.US)
    return map.map { (ts, list) ->
        list.sortBy { it.strike }
        ExpiryGroup(ts, fmt.format(Date(ts)), ceil((ts - now) / (1000.0 * 60 * 60 * 24)).toLong(), list)
    }.sortedBy { it.timestamp }
}

@Composable
private fun ErrorCard(onRetry: () -> Unit) {
    val colors = appColors
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(colors.redLight).padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("Unable to Load Options", color = colors.red, fontSize = 17.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(4.dp))
        Text("Check your network and try again", color = colors.textSecondary, fontSize = 14.sp)
        Spacer(Modifier.height(16.dp))
        Text("Retry", color = colors.primary, fontSize = 15.sp, fontWeight = FontWeight.Bold, modifier = Modifier.clickableCard(onClick = onRetry))
    }
}

private fun buildChain(instruments: List<OptionInstrument>, summaries: List<OptionSummary>): List<ChainRow> {
    val strikeMap = LinkedHashMap<Double, Pair<OptionInstrument?, OptionInstrument?>>()
    for (inst in instruments) {
        val entry = strikeMap[inst.strike] ?: (null to null)
        strikeMap[inst.strike] = if (inst.optionType == "call") inst to entry.second else entry.first to inst
    }
    val sumMap = summaries.associateBy { it.instrumentName }
    return strikeMap.map { (strike, pair) ->
        ChainRow(strike, pair.first, pair.second, pair.first?.let { sumMap[it.instrumentName] }, pair.second?.let { sumMap[it.instrumentName] })
    }.sortedBy { it.strike }
}
