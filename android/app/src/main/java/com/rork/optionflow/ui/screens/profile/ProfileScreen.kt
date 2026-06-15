package com.rork.optionflow.ui.screens.profile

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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.HelpOutline
import androidx.compose.material.icons.automirrored.filled.Login
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.CreditCard
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.Mail
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Public
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Storage
import androidx.compose.material.icons.filled.WorkspacePremium
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.rork.optionflow.ui.AppViewModel
import com.rork.optionflow.ui.AuthViewModel
import com.rork.optionflow.ui.PlanTier
import com.rork.optionflow.ui.ThemeMode
import com.rork.optionflow.ui.components.clickableCard
import com.rork.optionflow.ui.theme.AppColors
import com.rork.optionflow.ui.theme.appColors

@Composable
fun ProfileScreen(vm: AppViewModel, authVm: AuthViewModel) {
    val colors = appColors
    val authState by authVm.state.collectAsState()
    val theme by vm.theme.collectAsState()
    val subscription by vm.subscription.collectAsState()
    val user = authState.user

    var notifications by remember { mutableStateOf(true) }
    var autoRefresh by remember { mutableStateOf(true) }
    var showSignOut by remember { mutableStateOf(false) }
    var showCancel by remember { mutableStateOf(false) }

    if (user == null) return

    val tierLabel = when {
        vm.isTrialing -> "Free Trial (${vm.daysLeftInTrial}d left)"
        subscription.tier == PlanTier.MONTHLY -> "Monthly Pro"
        subscription.tier == PlanTier.YEARLY -> "Yearly Pro"
        else -> "Free Tier"
    }

    Column(Modifier.fillMaxWidth().background(colors.bg).verticalScroll(rememberScrollState()).padding(bottom = 40.dp)) {
        // Header
        Column(
            Modifier.fillMaxWidth().background(colors.bgSurface).padding(vertical = 36.dp, horizontal = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Box(Modifier.size(88.dp).clip(CircleShape).background(colors.blueLight).border(3.dp, colors.primary.copy(alpha = 0.13f), CircleShape), contentAlignment = Alignment.Center) {
                Text((user.name ?: user.email).first().uppercase(), color = colors.primary, fontSize = 36.sp, fontWeight = FontWeight.Bold)
            }
            Spacer(Modifier.height(16.dp))
            Text(user.name ?: "Trader", color = colors.textPrimary, fontSize = 22.sp, fontWeight = FontWeight.ExtraBold)
            Spacer(Modifier.height(4.dp))
            Text(user.email, color = colors.textSecondary, fontSize = 14.sp)
            Spacer(Modifier.height(12.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Badge(Icons.Filled.EmojiEvents, if (vm.isSubscribed) "Pro Trader" else "Trader", colors.gold, colors)
                Badge(Icons.Filled.Schedule, "Member", colors.primary, colors)
            }
        }

        // Appearance
        SectionTitle("Appearance", colors)
        Card(colors) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Icon(if (theme == ThemeMode.DARK) Icons.Filled.DarkMode else Icons.Filled.LightMode, null, tint = if (theme == ThemeMode.DARK) colors.textSecondary else colors.gold, modifier = Modifier.size(18.dp))
                Column(Modifier.weight(1f)) {
                    Text(if (theme == ThemeMode.DARK) "Dark Mode" else "Light Mode", color = colors.textPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                    Text("Switch between light and dark appearance", color = colors.textMuted, fontSize = 12.sp)
                }
                Switch(checked = theme == ThemeMode.DARK, onCheckedChange = { vm.toggleTheme() }, colors = switchColors(colors))
            }
        }

        // Account
        SectionTitle("Account", colors)
        Card(colors) {
            InfoItem(Icons.Filled.Mail, "Email", user.email, colors)
            Divider(colors)
            InfoItem(Icons.Filled.Security, "Account ID", user.id.take(12) + "...", colors)
        }

        // Subscription
        SectionTitle("Subscription", colors)
        Card(colors) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.WorkspacePremium, null, tint = if (vm.isSubscribed || vm.isTrialing) colors.gold else colors.textMuted, modifier = Modifier.size(20.dp))
                Column(Modifier.weight(1f).padding(start = 12.dp)) {
                    Text(tierLabel, color = colors.textPrimary, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                    Text(
                        when {
                            vm.isTrialing -> "Full Pro access — no charges yet"
                            vm.isSubscribed -> "Active — renews ${if (subscription.tier == PlanTier.MONTHLY) "monthly" else "yearly"}"
                            else -> "Unlock premium signals and real-time data"
                        },
                        color = colors.textSecondary, fontSize = 12.sp,
                    )
                }
            }
            if (!vm.isSubscribed && !vm.isTrialing) {
                Divider(colors)
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(colors.primary).clickableCard { vm.startFreeTrial() }.padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Icon(Icons.Filled.Schedule, null, tint = Color.White, modifier = Modifier.size(16.dp))
                    Text("Start 24h Free Trial", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                    Icon(Icons.Filled.ChevronRight, null, tint = Color.White, modifier = Modifier.size(16.dp))
                }
                Spacer(Modifier.height(10.dp))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    PlanButton("$20", "/month", colors.bgHighlight, colors.borderLight, colors, Modifier.weight(1f)) { vm.subscribe(PlanTier.MONTHLY) }
                    PlanButton("$200", "/year", colors.goldLight, colors.gold, colors, Modifier.weight(1f)) { vm.subscribe(PlanTier.YEARLY) }
                }
            } else {
                Divider(colors)
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(colors.redLight).border(1.dp, colors.red.copy(alpha = 0.13f), RoundedCornerShape(10.dp)).clickableCard { showCancel = true }.padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Icon(Icons.Filled.CreditCard, null, tint = colors.red, modifier = Modifier.size(16.dp))
                    Text("Cancel Subscription", color = colors.red, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }

        // Settings
        SectionTitle("Settings", colors)
        Card(colors) {
            ToggleItem(Icons.Filled.Notifications, "Push Notifications", "Signal alerts and price movements", notifications, colors) { notifications = it }
            Divider(colors)
            ToggleItem(Icons.Filled.Public, "Auto-Refresh Data", "Update market data every 30 seconds", autoRefresh, colors) { autoRefresh = it }
        }

        // About — Data Sources field hidden (matches Expo behavior)
        SectionTitle("About", colors)
        Card(colors) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("Version", color = colors.textPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                Text("2.0.0", color = colors.textSecondary, fontSize = 14.sp)
            }
            Divider(colors)
            LinkItem(Icons.Filled.Info, "Privacy Policy", colors)
            Divider(colors)
            LinkItem(Icons.AutoMirrored.Filled.HelpOutline, "Help & Support", colors)
        }

        // Disclaimer
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 24.dp).clip(RoundedCornerShape(12.dp)).background(colors.bgSurface).border(1.dp, colors.borderLight, RoundedCornerShape(12.dp)).padding(16.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Icon(Icons.Filled.Storage, null, tint = colors.textMuted, modifier = Modifier.size(16.dp))
            Text(
                "Trading Pulse provides trading signals for informational purposes only. This is not financial advice. Cryptocurrency options trading involves substantial risk of loss and is not suitable for all investors.",
                color = colors.textMuted, fontSize = 12.sp, lineHeight = 18.sp,
            )
        }

        // Danger zone
        SectionTitle("Danger Zone", colors, colors.red)
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 16.dp).clip(RoundedCornerShape(14.dp)).background(colors.redLight).border(1.dp, colors.red.copy(alpha = 0.13f), RoundedCornerShape(14.dp)).clickableCard { showSignOut = true }.padding(16.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Icon(Icons.AutoMirrored.Filled.Login, null, tint = colors.red, modifier = Modifier.size(18.dp))
            Text("Sign Out", color = colors.red, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
            Icon(Icons.Filled.ChevronRight, null, tint = colors.red, modifier = Modifier.size(16.dp))
        }
        Spacer(Modifier.height(32.dp))
    }

    if (showSignOut) {
        AlertDialog(
            onDismissRequest = { showSignOut = false },
            title = { Text("Sign Out") },
            text = { Text("Are you sure you want to sign out?") },
            confirmButton = { TextButton(onClick = { authVm.signOut(); showSignOut = false }) { Text("Sign Out", color = colors.red) } },
            dismissButton = { TextButton(onClick = { showSignOut = false }) { Text("Cancel") } },
            containerColor = colors.bgSurface,
        )
    }
    if (showCancel) {
        AlertDialog(
            onDismissRequest = { showCancel = false },
            title = { Text("Cancel Subscription") },
            text = { Text("Are you sure you want to cancel your subscription?") },
            confirmButton = { TextButton(onClick = { vm.cancelSubscription(); showCancel = false }) { Text("Cancel", color = colors.red) } },
            dismissButton = { TextButton(onClick = { showCancel = false }) { Text("Keep Plan") } },
            containerColor = colors.bgSurface,
        )
    }
}

@Composable
private fun SectionTitle(text: String, colors: AppColors, color: Color = colors.textMuted) {
    Text(text.uppercase(), color = color, fontSize = 13.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.5.sp, modifier = Modifier.padding(start = 16.dp, top = 24.dp, bottom = 10.dp))
}

@Composable
private fun Card(colors: AppColors, content: @Composable () -> Unit) {
    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp).clip(RoundedCornerShape(14.dp)).background(colors.bgSurface).border(1.dp, colors.borderLight, RoundedCornerShape(14.dp)).padding(16.dp)) {
        content()
    }
}

@Composable
private fun Divider(colors: AppColors) = Box(Modifier.fillMaxWidth().height(1.dp).padding(vertical = 0.dp).background(colors.borderLight).padding(vertical = 6.dp))

@Composable
private fun Badge(icon: ImageVector, label: String, tint: Color, colors: AppColors) {
    Row(Modifier.clip(RoundedCornerShape(20.dp)).background(colors.bgHighlight).border(1.dp, colors.borderLight, RoundedCornerShape(20.dp)).padding(horizontal = 10.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        Icon(icon, null, tint = tint, modifier = Modifier.size(12.dp))
        Text(label, color = colors.textSecondary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun InfoItem(icon: ImageVector, label: String, value: String, colors: AppColors) {
    Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Icon(icon, null, tint = colors.textSecondary, modifier = Modifier.size(18.dp))
        Column(Modifier.weight(1f)) {
            Text(label, color = colors.textPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
            Text(value, color = colors.textSecondary, fontSize = 13.sp)
        }
    }
}

@Composable
private fun ToggleItem(icon: ImageVector, label: String, desc: String, value: Boolean, colors: AppColors, onToggle: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Icon(icon, null, tint = colors.textSecondary, modifier = Modifier.size(18.dp))
        Column(Modifier.weight(1f)) {
            Text(label, color = colors.textPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
            Text(desc, color = colors.textMuted, fontSize = 12.sp)
        }
        Switch(checked = value, onCheckedChange = onToggle, colors = switchColors(colors))
    }
}

@Composable
private fun LinkItem(icon: ImageVector, label: String, colors: AppColors) {
    Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Icon(icon, null, tint = colors.textSecondary, modifier = Modifier.size(18.dp))
        Text(label, color = colors.textPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
        Icon(Icons.Filled.ChevronRight, null, tint = colors.textMuted, modifier = Modifier.size(16.dp))
    }
}

@Composable
private fun PlanButton(price: String, period: String, bg: Color, border: Color, colors: AppColors, modifier: Modifier, onClick: () -> Unit) {
    Column(modifier.clip(RoundedCornerShape(12.dp)).background(bg).border(1.dp, border, RoundedCornerShape(12.dp)).clickableCard(onClick = onClick).padding(vertical = 14.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(price, color = colors.textPrimary, fontSize = 22.sp, fontWeight = FontWeight.ExtraBold)
        Text(period, color = colors.textMuted, fontSize = 11.sp)
    }
}

@Composable
private fun switchColors(colors: AppColors) = SwitchDefaults.colors(
    checkedThumbColor = colors.primary,
    checkedTrackColor = colors.primary.copy(alpha = 0.3f),
    uncheckedThumbColor = colors.textMuted,
    uncheckedTrackColor = colors.bgHighlight,
)
