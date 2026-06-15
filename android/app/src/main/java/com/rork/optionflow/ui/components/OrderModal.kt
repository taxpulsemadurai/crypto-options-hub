package com.rork.optionflow.ui.components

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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.TrendingDown
import androidx.compose.material.icons.automirrored.filled.TrendingUp
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.rork.optionflow.data.ApiService
import com.rork.optionflow.data.Currency
import com.rork.optionflow.data.OptionType
import com.rork.optionflow.data.OrderKind
import com.rork.optionflow.data.OrderSide
import com.rork.optionflow.data.PlaceOrderParams
import com.rork.optionflow.ui.theme.AppColors
import com.rork.optionflow.ui.theme.appColors

data class OrderDraft(
    val currency: Currency,
    val instrumentName: String,
    val strike: Double,
    val optionType: OptionType,
    val expiryTimestamp: Long,
    val expiryLabel: String,
    val bid: Double,
    val ask: Double,
    val mark: Double,
    val spot: Double,
)

@Composable
fun OrderModal(
    draft: OrderDraft,
    balance: Double,
    onClose: () -> Unit,
    onSubmit: (PlaceOrderParams) -> Pair<Boolean, String>,
) {
    val colors = appColors
    var side by remember { mutableStateOf(OrderSide.BUY) }
    var orderKind by remember { mutableStateOf(OrderKind.MARKET) }
    var qty by remember { mutableStateOf("1") }
    var triggerPrice by remember(draft) {
        mutableStateOf("%.2f".format(if (draft.optionType == OptionType.CALL) draft.ask else draft.bid).takeIf { (if (draft.optionType == OptionType.CALL) draft.ask else draft.bid) > 0 } ?: "%.2f".format(draft.mark))
    }
    var feedback by remember { mutableStateOf("") }

    val quantity = qty.toDoubleOrNull()?.coerceAtLeast(0.0) ?: 0.0
    val trigger = triggerPrice.toDoubleOrNull()?.coerceAtLeast(0.0) ?: 0.0
    val quotePrice = if (orderKind == OrderKind.MARKET) {
        if (side == OrderSide.BUY) (draft.ask.takeIf { it > 0 } ?: draft.mark) else (draft.bid.takeIf { it > 0 } ?: draft.mark)
    } else trigger
    val sellerMargin = ApiService.computeSellerMargin(draft.optionType, draft.strike, draft.spot, draft.mark.takeIf { it > 0 } ?: quotePrice)
    val perUnitCost = if (side == OrderSide.BUY) quotePrice else sellerMargin
    val totalCost = perUnitCost * quantity
    val insufficient = totalCost > balance

    val accent = if (side == OrderSide.BUY) colors.green else colors.red
    val typeColor = if (draft.optionType == OptionType.CALL) colors.green else colors.red

    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Column(
            Modifier.fillMaxWidth().padding(top = 80.dp)
                .clip(RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp))
                .background(colors.bgSurface)
                .padding(horizontal = 20.dp, vertical = 16.dp),
        ) {
            // Header
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Box(Modifier.clip(RoundedCornerShape(10.dp)).background(typeColor.copy(alpha = 0.10f)).padding(horizontal = 10.dp, vertical = 6.dp)) {
                        Text(draft.optionType.name, color = typeColor, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
                    }
                    Column {
                        Text("${draft.currency.name} $" + formatInt(draft.strike), color = colors.textPrimary, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
                        Text(draft.expiryLabel, color = colors.textMuted, fontSize = 12.sp)
                    }
                }
                Icon(Icons.Filled.Close, "Close", tint = colors.textMuted, modifier = Modifier.clickableCard(onClick = onClose).padding(6.dp))
            }
            Spacer(Modifier.height(16.dp))

            // Quotes
            Row(
                Modifier.fillMaxWidth().border(1.dp, colors.borderLight, RoundedCornerShape(14.dp)).padding(vertical = 12.dp),
            ) {
                Quote("Bid", draft.bid, colors, Modifier.weight(1f))
                Quote("Mark", draft.mark, colors, Modifier.weight(1f))
                Quote("Ask", draft.ask, colors, Modifier.weight(1f))
            }
            Spacer(Modifier.height(18.dp))

            // Buy/Sell
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(colors.bgHighlight).padding(4.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                listOf(OrderSide.BUY to colors.green, OrderSide.SELL to colors.red).forEach { (s, c) ->
                    val active = side == s
                    Row(
                        Modifier.weight(1f).clip(RoundedCornerShape(11.dp)).background(if (active) c else Color.Transparent)
                            .clickableCard { side = s }.padding(vertical = 11.dp),
                        horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(if (s == OrderSide.BUY) Icons.AutoMirrored.Filled.TrendingUp else Icons.AutoMirrored.Filled.TrendingDown, null, tint = if (active) colors.textInverse else c, modifier = Modifier.size(14.dp))
                        Spacer(Modifier.size(6.dp))
                        Text(if (s == OrderSide.BUY) "Buy" else "Sell", color = if (active) colors.textInverse else c, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
            Spacer(Modifier.height(18.dp))

            // Order type
            FieldLabel("Order Type", colors)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(OrderKind.MARKET to "Market", OrderKind.LIMIT to "Limit", OrderKind.STOP to "Stop Loss").forEach { (k, label) ->
                    val active = orderKind == k
                    Box(
                        Modifier.weight(1f).clip(RoundedCornerShape(12.dp))
                            .background(if (active) colors.primary.copy(alpha = 0.07f) else colors.bgElevated)
                            .border(1.5.dp, if (active) colors.primary else colors.borderLight, RoundedCornerShape(12.dp))
                            .clickableCard { orderKind = k }.padding(vertical = 11.dp),
                        contentAlignment = Alignment.Center,
                    ) { Text(label, color = if (active) colors.primary else colors.textSecondary, fontSize = 13.sp, fontWeight = FontWeight.Bold) }
                }
            }
            Spacer(Modifier.height(18.dp))

            if (orderKind != OrderKind.MARKET) {
                FieldLabel(if (orderKind == OrderKind.LIMIT) "Limit Price ($)" else "Stop Price ($)", colors)
                StyledField(triggerPrice, { triggerPrice = it }, colors)
                Spacer(Modifier.height(18.dp))
            }

            // Quantity
            FieldLabel("Quantity", colors)
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                StepButton(Icons.Filled.Remove, colors) {
                    val v = (qty.toDoubleOrNull() ?: 0.0) - 1
                    val nv = v.coerceAtLeast(0.01)
                    qty = if (nv % 1.0 == 0.0) nv.toInt().toString() else "%.2f".format(nv)
                }
                Box(Modifier.weight(1f).clip(RoundedCornerShape(14.dp)).background(colors.bgElevated).border(1.dp, colors.borderLight, RoundedCornerShape(14.dp))) {
                    TextField(
                        value = qty, onValueChange = { qty = it },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        singleLine = true,
                        colors = transparentFieldColors(colors),
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
                StepButton(Icons.Filled.Add, colors) {
                    val v = (qty.toDoubleOrNull() ?: 0.0) + 1
                    qty = if (v % 1.0 == 0.0) v.toInt().toString() else "%.2f".format(v)
                }
            }
            Spacer(Modifier.height(16.dp))

            // Cost summary
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(colors.bgHighlight).padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                SummaryRow(if (side == OrderSide.BUY) "Premium / unit" else "Margin / unit", "$" + "%.2f".format(perUnitCost), colors.textPrimary, colors)
                SummaryRow(if (side == OrderSide.BUY) "Total premium" else "Total margin", "$" + "%.2f".format(totalCost), accent, colors, large = true)
                SummaryRow("Available", "$" + formatInt(balance), colors.textSecondary, colors)
            }

            if (feedback.isNotEmpty()) {
                Spacer(Modifier.height(10.dp))
                Text(feedback, color = colors.red, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.fillMaxWidth(), textAlign = androidx.compose.ui.text.style.TextAlign.Center)
            }
            Spacer(Modifier.height(14.dp))

            Box(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp))
                    .background(if (insufficient) colors.textMuted else accent)
                    .clickableCard(enabled = !insufficient) {
                        if (quantity <= 0) { feedback = "Enter a valid quantity."; return@clickableCard }
                        if (orderKind != OrderKind.MARKET && trigger <= 0) { feedback = "Enter a valid trigger price."; return@clickableCard }
                        val res = onSubmit(
                            PlaceOrderParams(
                                currency = draft.currency, instrumentName = draft.instrumentName, strike = draft.strike,
                                optionType = draft.optionType, side = side, orderKind = orderKind,
                                expiryTimestamp = draft.expiryTimestamp, expiryLabel = draft.expiryLabel,
                                price = if (orderKind == OrderKind.MARKET) quotePrice else (draft.mark.takeIf { it > 0 } ?: quotePrice),
                                triggerPrice = if (orderKind == OrderKind.MARKET) null else trigger,
                                quantity = quantity,
                            )
                        )
                        if (res.first) onClose() else feedback = res.second
                    }
                    .padding(vertical = 16.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    if (insufficient) "Insufficient Balance"
                    else "${if (side == OrderSide.BUY) "Buy" else "Sell"} ${if (orderKind == OrderKind.MARKET) "Now" else "— Place Order"}",
                    color = colors.textInverse, fontSize = 16.sp, fontWeight = FontWeight.ExtraBold,
                )
            }
            Spacer(Modifier.height(8.dp))
        }
    }
}

@Composable
private fun Quote(label: String, value: Double, colors: AppColors, modifier: Modifier) {
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        Text(label.uppercase(), color = colors.textMuted, fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.height(3.dp))
        Text("$" + "%.2f".format(value), color = colors.textPrimary, fontSize = 15.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun FieldLabel(text: String, colors: AppColors) {
    Text(text.uppercase(), color = colors.textSecondary, fontSize = 12.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.4.sp)
    Spacer(Modifier.height(8.dp))
}

@Composable
private fun StyledField(value: String, onChange: (String) -> Unit, colors: AppColors) {
    Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(colors.bgElevated).border(1.dp, colors.borderLight, RoundedCornerShape(12.dp))) {
        TextField(
            value = value, onValueChange = onChange,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), singleLine = true,
            colors = transparentFieldColors(colors), modifier = Modifier.fillMaxWidth(),
        )
    }
}

@OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)
@Composable
private fun transparentFieldColors(colors: AppColors) = TextFieldDefaults.colors(
    focusedContainerColor = Color.Transparent,
    unfocusedContainerColor = Color.Transparent,
    focusedIndicatorColor = Color.Transparent,
    unfocusedIndicatorColor = Color.Transparent,
    focusedTextColor = colors.textPrimary,
    unfocusedTextColor = colors.textPrimary,
    cursorColor = colors.primary,
)

@Composable
private fun StepButton(icon: androidx.compose.ui.graphics.vector.ImageVector, colors: AppColors, onClick: () -> Unit) {
    Box(Modifier.size(48.dp).clip(RoundedCornerShape(14.dp)).background(colors.bgHighlight).clickableCard(onClick = onClick), contentAlignment = Alignment.Center) {
        Icon(icon, null, tint = colors.textPrimary, modifier = Modifier.size(18.dp))
    }
}

@Composable
private fun SummaryRow(label: String, value: String, valueColor: Color, colors: AppColors, large: Boolean = false) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
        Text(label, color = colors.textMuted, fontSize = 13.sp)
        Text(value, color = valueColor, fontSize = if (large) 17.sp else 14.sp, fontWeight = if (large) FontWeight.ExtraBold else FontWeight.Bold)
    }
}
