package com.rork.optionflow.ui.screens.auth

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.TrendingUp
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.rork.optionflow.ui.AuthViewModel
import com.rork.optionflow.ui.components.clickableCard
import com.rork.optionflow.ui.theme.appColors

@Composable
fun AuthScreen(authViewModel: AuthViewModel) {
    val state by authViewModel.state.collectAsState()
    val colors = appColors

    Column(
        Modifier.fillMaxSize().background(colors.bg).padding(horizontal = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Spacer(Modifier.height(80.dp))

        // Logo
        Box(
            Modifier.size(80.dp)
                .clip(RoundedCornerShape(22.dp))
                .background(colors.primaryLight.copy(alpha = 0.08f))
                .border(1.dp, colors.primary.copy(alpha = 0.12f), RoundedCornerShape(22.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(Icons.Filled.TrendingUp, null, tint = colors.primary, modifier = Modifier.size(40.dp))
        }

        Spacer(Modifier.height(20.dp))
        Text("Trading Pulse", fontSize = 36.sp, fontWeight = FontWeight.ExtraBold, color = colors.textPrimary)
        Spacer(Modifier.height(8.dp))
        Text(
            "Professional Crypto Options\nTrading Signals",
            fontSize = 16.sp, color = colors.textSecondary, textAlign = TextAlign.Center, lineHeight = 24.sp,
        )

        Spacer(Modifier.height(24.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FeaturePill(Icons.Filled.Bolt, "Real-time Data", colors.gold)
            FeaturePill(Icons.Filled.TrendingUp, "Live Signals", colors.green)
            FeaturePill(Icons.Filled.Security, "Secure", colors.primary)
        }

        Spacer(Modifier.weight(1f))

        // Error
        if (state.error != null) {
            Row(
                Modifier.fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(colors.redLight)
                    .border(1.dp, colors.red.copy(alpha = 0.13f), RoundedCornerShape(12.dp))
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(state.error ?: "", color = colors.red, fontSize = 13.sp, modifier = Modifier.weight(1f))
                Text(
                    "Dismiss", color = colors.red, fontSize = 13.sp, fontWeight = FontWeight.Bold,
                    modifier = Modifier.clickableCard { authViewModel.clearError() }.padding(start = 8.dp),
                )
            }
            Spacer(Modifier.height(12.dp))
        }

        // Google button
        Row(
            Modifier.fillMaxWidth()
                .height(54.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(Color.White)
                .border(1.dp, colors.border, RoundedCornerShape(16.dp))
                .clickableCard(enabled = !state.isSigningIn) { authViewModel.signIn("google") },
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (state.isSigningIn) {
                CircularProgressIndicator(color = colors.primary, modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                Spacer(Modifier.size(8.dp))
                Text("Signing in...", color = Color(0xFF1A1D2E), fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
            } else {
                Box(
                    Modifier.size(22.dp).clip(CircleShape).background(Color(0xFF4285F4)),
                    contentAlignment = Alignment.Center,
                ) { Text("G", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp) }
                Spacer(Modifier.size(10.dp))
                Text("Continue with Google", color = Color(0xFF1A1D2E), fontWeight = FontWeight.Bold, fontSize = 16.sp)
            }
        }

        Spacer(Modifier.height(16.dp))
        Text(
            "By continuing, you agree to our Terms of Service and Privacy Policy",
            color = colors.textMuted, fontSize = 12.sp, textAlign = TextAlign.Center,
        )
        Spacer(Modifier.height(48.dp))
    }
}

@Composable
private fun FeaturePill(icon: ImageVector, label: String, tint: Color) {
    val colors = appColors
    Row(
        Modifier.clip(RoundedCornerShape(20.dp))
            .background(colors.bgHighlight)
            .border(1.dp, colors.borderLight, RoundedCornerShape(20.dp))
            .padding(horizontal = 12.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Icon(icon, null, tint = tint, modifier = Modifier.size(12.dp))
        Text(label, color = colors.textSecondary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
    }
}
