package com.rork.optionflow.ui.screens.dashboard

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.TrendingDown
import androidx.compose.material.icons.automirrored.filled.TrendingUp
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.rork.optionflow.data.CoinMarketData
import com.rork.optionflow.ui.AppViewModel
import com.rork.optionflow.ui.components.Shimmer
import com.rork.optionflow.ui.components.Sparkline
import com.rork.optionflow.ui.components.clickableCard
import com.rork.optionflow.ui.components.formatCompactUsd
import com.rork.optionflow.ui.components.formatInt
import com.rork.optionflow.ui.components.formatPct
import com.rork.optionflow.ui.components.formatPrice2
import com.rork.optionflow.ui.theme.AppColors
import com.rork.optionflow.ui.theme.appColors

@OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)
@Composable
fun DashboardScreen(vm: AppViewModel, nav: NavHostController) {
    val state by vm.market.collectAsState()
    val colors = appColors

    PullToRefreshBox(
        isRefreshing = state.isRefreshing,
        onRefresh = { vm.loadMarket(refresh = true) },
        modifier = Modifier.background(colors.bg),
    ) {
        LazyColumn(
            Modifier.fillMaxWidth(),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (state.isLoading && state.coins.isEmpty()) {
                item { OverviewSkeleton() }
                item { SectionTitle("Markets") }
                items3 { Shimmer(Modifier.fillMaxWidth().height(190.dp), 18) }
            } else if (state.isError) {
                item { ErrorCard { vm.loadMarket(refresh = true) } }
            } else {
                val btc = state.coins.find { it.id == "bitcoin" }
                val eth = state.coins.find { it.id == "ethereum" }
                val totalVolume = state.coins.sumOf { it.totalVolume }
                item { MarketOverview(btc, eth, totalVolume, colors) { nav.navigate("chart/$it") } }
                item { SectionTitle("Markets") }
                state.coins.forEach { coin ->
                    item(key = coin.id) {
                        Box(Modifier.clickableCard { nav.navigate("chart/${coin.id}") }) {
                            MarketCard(coin, colors)
                        }
                    }
                }
            }
            item { Spacer(Modifier.height(24.dp)) }
        }
    }
}

private fun androidx.compose.foundation.lazy.LazyListScope.items3(content: @Composable () -> Unit) {
    items(2) { content() }
}

@Composable
private fun SectionTitle(text: String) {
    Text(
        text.uppercase(), color = appColors.textSecondary, fontSize = 14.sp,
        fontWeight = FontWeight.Bold, letterSpacing = 0.5.sp,
    )
}

@Composable
private fun MarketOverview(
    btc: CoinMarketData?, eth: CoinMarketData?, totalVolume: Double,
    colors: AppColors, onChart: (String) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        SectionTitle("Market Overview")
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            OverviewCard(
                "BTC Price",
                btc?.let { "$" + formatInt(it.currentPrice) } ?: "--",
                btc?.priceChangePercentage24h, colors, Modifier.weight(1f), tapLabel = "Chart",
            ) { onChart("bitcoin") }
            OverviewCard(
                "ETH Price",
                eth?.let { "$" + formatInt(it.currentPrice) } ?: "--",
                eth?.priceChangePercentage24h, colors, Modifier.weight(1f), tapLabel = "Chart",
            ) { onChart("ethereum") }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            OverviewCard("24h Volume", formatCompactUsd(totalVolume), null, colors, Modifier.weight(1f))
            OverviewCard(
                "24h Change",
                btc?.priceChangePercentage24h?.let { formatPct(it) } ?: "--",
                btc?.priceChangePercentage24h, colors, Modifier.weight(1f), valueIsChange = true,
            )
        }
    }
}

@Composable
private fun OverviewCard(
    label: String, value: String, change: Double?, colors: AppColors,
    modifier: Modifier = Modifier, tapLabel: String? = null, valueIsChange: Boolean = false,
    onClick: (() -> Unit)? = null,
) {
    val positive = (change ?: 0.0) >= 0
    val valueColor = when {
        valueIsChange || change != null && tapLabel != null -> if (positive) colors.green else colors.red
        else -> colors.textPrimary
    }
    var m = modifier
        .clip(RoundedCornerShape(16.dp))
        .background(colors.bgSurface)
        .border(if (onClick != null) 2.dp else 1.dp, if (onClick != null) colors.borderProminent else colors.borderLight, RoundedCornerShape(16.dp))
    if (onClick != null) m = m.clickableCard(onClick = onClick)
    Column(m.padding(horizontal = 14.dp, vertical = 18.dp)) {
        Text(label.uppercase(), color = colors.textMuted, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 0.5.sp)
        Spacer(Modifier.height(6.dp))
        Text(value, color = if (tapLabel != null) valueColor else if (valueIsChange) valueColor else colors.textPrimary, fontSize = 24.sp, fontWeight = FontWeight.ExtraBold)
        if (change != null && tapLabel != null) {
            Spacer(Modifier.height(6.dp))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                Icon(if (positive) Icons.AutoMirrored.Filled.TrendingUp else Icons.AutoMirrored.Filled.TrendingDown, null, tint = if (positive) colors.green else colors.red, modifier = Modifier.size(12.dp))
                Text(formatPct(change), color = if (positive) colors.green else colors.red, fontSize = 14.sp, fontWeight = FontWeight.Bold)
            }
        }
        if (tapLabel != null) {
            Spacer(Modifier.height(8.dp))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                Icon(Icons.Filled.ChevronRight, null, tint = colors.textMuted, modifier = Modifier.size(12.dp))
                Text(tapLabel.uppercase(), color = colors.textMuted, fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

@Composable
private fun MarketCard(coin: CoinMarketData, colors: AppColors) {
    val positive = coin.priceChangePercentage24h >= 0
    val accent = if (positive) colors.green else colors.red
    Column(
        Modifier.fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(colors.bgSurface)
            .border(2.dp, colors.borderProminent, RoundedCornerShape(18.dp))
            .padding(16.dp),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Box(Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(accent.copy(alpha = 0.10f)), contentAlignment = Alignment.Center) {
                    Text(coin.symbol.uppercase().first().toString(), color = accent, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                }
                Column {
                    Text(coin.name, color = colors.textPrimary, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                    Text("${coin.symbol.uppercase()}/USD", color = colors.textMuted, fontSize = 12.sp)
                }
            }
            Row(
                Modifier.clip(RoundedCornerShape(20.dp)).background(accent.copy(alpha = 0.10f)).padding(horizontal = 10.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Icon(if (positive) Icons.AutoMirrored.Filled.TrendingUp else Icons.AutoMirrored.Filled.TrendingDown, null, tint = accent, modifier = Modifier.size(14.dp))
                Text(formatPct(coin.priceChangePercentage24h), color = accent, fontSize = 14.sp, fontWeight = FontWeight.Bold)
            }
        }
        Spacer(Modifier.height(12.dp))
        Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("$" + formatPrice2(coin.currentPrice), color = colors.textPrimary, fontSize = 30.sp, fontWeight = FontWeight.ExtraBold)
            Text((if (positive) "+" else "") + "%.2f".format(coin.priceChange24h), color = accent, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(bottom = 4.dp))
        }
        if (coin.sparkline.size > 1) {
            Spacer(Modifier.height(12.dp))
            Sparkline(coin.sparkline, accent, Modifier.fillMaxWidth().height(56.dp))
        }
        Spacer(Modifier.height(12.dp))
        Row(Modifier.fillMaxWidth().border(0.dp, Color.Transparent).padding(top = 8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Metric("24h High", "$" + formatInt(coin.high24h), colors)
            Metric("24h Low", "$" + formatInt(coin.low24h), colors)
            Metric("Volume", formatCompactUsd(coin.totalVolume), colors)
        }
    }
}

@Composable
private fun Metric(label: String, value: String, colors: AppColors) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(label.uppercase(), color = colors.textMuted, fontSize = 11.sp, fontWeight = FontWeight.Medium, letterSpacing = 0.5.sp)
        Spacer(Modifier.height(4.dp))
        Text(value, color = colors.textSecondary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun OverviewSkeleton() {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Shimmer(Modifier.weight(1f).height(110.dp), 16)
            Shimmer(Modifier.weight(1f).height(110.dp), 16)
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Shimmer(Modifier.weight(1f).height(110.dp), 16)
            Shimmer(Modifier.weight(1f).height(110.dp), 16)
        }
    }
}

@Composable
private fun ErrorCard(onRetry: () -> Unit) {
    val colors = appColors
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(colors.redLight).padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("Unable to Load Data", color = colors.red, fontSize = 17.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(4.dp))
        Text("Check your connection and try again", color = colors.textSecondary, fontSize = 14.sp)
        Spacer(Modifier.height(16.dp))
        Text("Retry", color = colors.primary, fontSize = 15.sp, fontWeight = FontWeight.Bold, modifier = Modifier.clickableCard(onClick = onRetry))
    }
}
