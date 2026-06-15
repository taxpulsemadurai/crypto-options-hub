package com.rork.optionflow.ui.screens.positions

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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.TrendingDown
import androidx.compose.material.icons.automirrored.filled.TrendingUp
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Inbox
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import com.rork.optionflow.data.PaperPosition
import com.rork.optionflow.data.PaperTradingRepository
import com.rork.optionflow.data.PendingOrder
import com.rork.optionflow.ui.AppViewModel
import com.rork.optionflow.ui.components.clickableCard
import com.rork.optionflow.ui.components.formatInt
import com.rork.optionflow.ui.theme.AppColors
import com.rork.optionflow.ui.theme.appColors

@Composable
fun PositionsScreen(vm: AppViewModel, nav: NavHostController) {
    val colors = appColors
    val paper by vm.paper.collectAsState()
    var closeId by remember { mutableStateOf<String?>(null) }
    var cancelId by remember { mutableStateOf<String?>(null) }

    val totalEquity = paper.balance + vm.portfolioValue
    val totalPnl = vm.totalPnl
    val pnlColor = if (totalPnl >= 0) colors.green else colors.red
    val hasActivity = paper.positions.isNotEmpty() || paper.pendingOrders.isNotEmpty()

    Column(
        Modifier.fillMaxWidth().background(colors.bg).verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        // Equity summary
        Column(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(colors.bgSurface)
                .border(2.dp, colors.borderProminent, RoundedCornerShape(18.dp)).padding(18.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(Icons.Filled.AccountBalanceWallet, null, tint = colors.primary, modifier = Modifier.size(18.dp))
                Text("Portfolio", color = colors.primary, fontSize = 15.sp, fontWeight = FontWeight.Bold)
            }
            Spacer(Modifier.height(6.dp))
            Text("$" + "%,.2f".format(totalEquity), color = colors.textPrimary, fontSize = 32.sp, fontWeight = FontWeight.ExtraBold)
            Spacer(Modifier.height(10.dp))
            Row(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(pnlColor.copy(alpha = 0.12f)).padding(vertical = 8.dp),
                horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(if (totalPnl >= 0) Icons.AutoMirrored.Filled.TrendingUp else Icons.AutoMirrored.Filled.TrendingDown, null, tint = pnlColor, modifier = Modifier.size(14.dp))
                Spacer(Modifier.width(6.dp))
                Text((if (totalPnl >= 0) "+" else "") + "$" + "%.2f".format(totalPnl) + " Unrealized P&L", color = pnlColor, fontSize = 14.sp, fontWeight = FontWeight.Bold)
            }
            Spacer(Modifier.height(14.dp))
            Row(Modifier.fillMaxWidth()) {
                SummaryItem("Cash", "$" + formatInt(paper.balance), colors, Modifier.weight(1f))
                SummaryDivider(colors)
                SummaryItem("Invested", "$" + formatInt(vm.portfolioValue), colors, Modifier.weight(1f))
                SummaryDivider(colors)
                SummaryItem("Open", "${paper.positions.size}", colors, Modifier.weight(1f))
            }
        }

        // Analysis CTA
        val hasPositions = paper.positions.isNotEmpty()
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp))
                .background(if (hasPositions) colors.primary else colors.bgSurface)
                .border(1.5.dp, if (hasPositions) Color.Transparent else colors.primary.copy(alpha = 0.25f), RoundedCornerShape(14.dp))
                .clickableCard(enabled = hasPositions) { nav.navigate("analysis") }
                .padding(vertical = 14.dp),
            horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(Icons.Filled.BarChart, null, tint = if (hasPositions) colors.textInverse else colors.primary, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text(
                if (hasPositions) "Open Strategy Analysis" else "Add positions to analyze",
                color = if (hasPositions) colors.textInverse else colors.primary, fontSize = 15.sp, fontWeight = FontWeight.Bold,
            )
        }

        // Pending orders
        if (paper.pendingOrders.isNotEmpty()) {
            SectionTitle("Pending Orders (${paper.pendingOrders.size})")
            paper.pendingOrders.forEach { PendingCard(it, colors) { cancelId = it.id } }
        }

        // Open positions
        if (paper.positions.isNotEmpty()) {
            SectionTitle("Open Positions (${paper.positions.size})")
            paper.positions.forEach { PositionCard(it, colors) { closeId = it.id } }
        }

        // Empty
        if (!hasActivity) {
            Column(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(colors.bgSurface).border(1.dp, colors.borderLight, RoundedCornerShape(16.dp)).padding(36.dp),
                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Icon(Icons.Filled.Inbox, null, tint = colors.textMuted, modifier = Modifier.size(40.dp))
                Text("No open positions", color = colors.textPrimary, fontSize = 16.sp, fontWeight = FontWeight.Bold)
                Text("Place a trade from the Options tab to see your positions and live P&L here.", color = colors.textMuted, fontSize = 13.sp, textAlign = TextAlign.Center, lineHeight = 19.sp)
            }
        }
        Spacer(Modifier.height(32.dp))
    }

    if (closeId != null) {
        AlertDialog(
            onDismissRequest = { closeId = null },
            title = { Text("Close Position") },
            text = { Text("Close this position at the current mark price?") },
            confirmButton = { TextButton(onClick = { vm.closePosition(closeId!!); closeId = null }) { Text("Close", color = colors.red) } },
            dismissButton = { TextButton(onClick = { closeId = null }) { Text("Cancel") } },
            containerColor = colors.bgSurface,
        )
    }
    if (cancelId != null) {
        AlertDialog(
            onDismissRequest = { cancelId = null },
            title = { Text("Cancel Order") },
            text = { Text("Remove this pending order?") },
            confirmButton = { TextButton(onClick = { vm.cancelOrder(cancelId!!); cancelId = null }) { Text("Cancel Order", color = colors.red) } },
            dismissButton = { TextButton(onClick = { cancelId = null }) { Text("Keep") } },
            containerColor = colors.bgSurface,
        )
    }
}

@Composable private fun SectionTitle(t: String) =
    Text(t.uppercase(), color = appColors.textSecondary, fontSize = 14.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.5.sp)

@Composable
private fun SummaryItem(label: String, value: String, colors: AppColors, modifier: Modifier) {
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        Text(label.uppercase(), color = colors.textMuted, fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.height(4.dp))
        Text(value, color = colors.textPrimary, fontSize = 16.sp, fontWeight = FontWeight.ExtraBold)
    }
}

@Composable
private fun SummaryDivider(colors: AppColors) = Box(Modifier.width(1.dp).height(34.dp).background(colors.borderLight))

@Composable
private fun PositionCard(pos: PaperPosition, colors: AppColors, onClose: () -> Unit) {
    val mark = pos.currentMarkPrice ?: pos.entryPrice
    val pnl = PaperTradingRepository.positionPnl(pos, mark)
    val pnlPct = if (pos.entryPrice > 0) pnl / (pos.entryPrice * pos.quantity) * 100 else 0.0
    val sideColor = if (pos.side == "buy") colors.green else colors.red
    val typeColor = if (pos.optionType == "call") colors.green else colors.red

    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(colors.bgSurface).border(1.dp, colors.borderLight, RoundedCornerShape(14.dp)).padding(14.dp),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(Modifier.clip(RoundedCornerShape(6.dp)).background(sideColor.copy(alpha = 0.10f)).padding(horizontal = 8.dp, vertical = 3.dp)) {
                    Text(if (pos.side == "buy") "LONG" else "SHORT", color = sideColor, fontSize = 10.sp, fontWeight = FontWeight.ExtraBold)
                }
                Text(
                    "${pos.currency} $" + formatInt(pos.strike) + " " + if (pos.optionType == "call") "CE" else "PE",
                    color = colors.textPrimary, fontSize = 15.sp, fontWeight = FontWeight.Bold,
                )
            }
            Box(Modifier.clip(RoundedCornerShape(8.dp)).background((if (pnl >= 0) colors.green else colors.red).copy(alpha = 0.12f)).padding(horizontal = 10.dp, vertical = 4.dp)) {
                Text((if (pnl >= 0) "+" else "") + "$" + "%.2f".format(pnl), color = if (pnl >= 0) colors.green else colors.red, fontSize = 13.sp, fontWeight = FontWeight.ExtraBold)
            }
        }
        Spacer(Modifier.height(12.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Metric("Entry", "$" + "%.2f".format(pos.entryPrice), colors.textPrimary, colors)
            Metric("Mark", "$" + "%.2f".format(mark), colors.textPrimary, colors)
            Metric("Qty", "${pos.quantity}", colors.textPrimary, colors)
            Metric("Return", (if (pnlPct >= 0) "+" else "") + "%.1f%%".format(pnlPct), if (pnlPct >= 0) colors.green else colors.red, colors)
        }
        Spacer(Modifier.height(12.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text(pos.expiryLabel, color = colors.textMuted, fontSize = 12.sp, modifier = Modifier.weight(1f))
            Row(
                Modifier.clip(RoundedCornerShape(10.dp)).background(colors.redLight).border(1.dp, colors.red.copy(alpha = 0.19f), RoundedCornerShape(10.dp)).clickableCard(onClick = onClose).padding(horizontal = 12.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Icon(Icons.Filled.Close, null, tint = colors.red, modifier = Modifier.size(12.dp))
                Text("Close", color = colors.red, fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun PendingCard(order: PendingOrder, colors: AppColors, onCancel: () -> Unit) {
    val sideColor = if (order.side == "buy") colors.green else colors.red
    val typeColor = if (order.optionType == "call") colors.green else colors.red
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(colors.bgSurface).border(1.dp, colors.borderLight, RoundedCornerShape(14.dp)).padding(14.dp),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(Modifier.clip(RoundedCornerShape(6.dp)).background(colors.gold.copy(alpha = 0.10f)).padding(horizontal = 8.dp, vertical = 3.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Icon(Icons.Filled.Schedule, null, tint = colors.gold, modifier = Modifier.size(11.dp))
                    Text(order.orderKind.uppercase(), color = colors.gold, fontSize = 10.sp, fontWeight = FontWeight.ExtraBold)
                }
                Text("${order.currency} $" + formatInt(order.strike) + " " + if (order.optionType == "call") "CE" else "PE", color = colors.textPrimary, fontSize = 15.sp, fontWeight = FontWeight.Bold)
            }
            Text(order.side.uppercase(), color = sideColor, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
        }
        Spacer(Modifier.height(12.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text("Trigger @ $" + "%.2f".format(order.triggerPrice) + " · Qty ${order.quantity}", color = colors.textMuted, fontSize = 12.sp, modifier = Modifier.weight(1f))
            Row(
                Modifier.clip(RoundedCornerShape(10.dp)).background(colors.bgHighlight).border(1.dp, colors.borderLight, RoundedCornerShape(10.dp)).clickableCard(onClick = onCancel).padding(horizontal = 12.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Icon(Icons.Filled.Close, null, tint = colors.textSecondary, modifier = Modifier.size(12.dp))
                Text("Cancel", color = colors.textSecondary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun Metric(label: String, value: String, valueColor: Color, colors: AppColors) {
    Column {
        Text(label.uppercase(), color = colors.textMuted, fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.height(3.dp))
        Text(value, color = valueColor, fontSize = 14.sp, fontWeight = FontWeight.Bold)
    }
}
