package com.rork.optionflow.ui.screens.chart

import android.annotation.SuppressLint
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.navigation.NavHostController
import com.rork.optionflow.ui.components.clickableCard
import com.rork.optionflow.ui.theme.appColors

private data class CoinConf(val name: String, val tvSymbol: String, val badge: String, val color: Color)

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun ChartScreen(coinId: String, navController: NavHostController) {
    val colors = appColors
    val conf = when (coinId) {
        "ethereum" -> CoinConf("Ethereum", "BINANCE:ETHUSDT", "ETH/USDT", Color(0xFF627EEA))
        else -> CoinConf("Bitcoin", "BINANCE:BTCUSDT", "BTC/USDT", Color(0xFFF7931A))
    }
    val tvTheme = if (colors.isDark) "dark" else "light"
    val bgHex = "%06X".format(0xFFFFFF and colors.bgSurface.toArgb())

    val html = """
        <!DOCTYPE html><html><head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
        <style>*{margin:0;padding:0;box-sizing:border-box}html,body{width:100%;height:100%;background:#$bgHex;overflow:hidden}#c{width:100%;height:100%}</style>
        </head><body><div id="c"></div>
        <script src="https://s3.tradingview.com/tv.js"></script>
        <script>
        function init(){if(typeof TradingView==='undefined'){setTimeout(init,200);return;}
        new TradingView.widget({"container_id":"c","symbol":"${conf.tvSymbol}","interval":"60","timezone":"Etc/UTC","theme":"$tvTheme","style":"1","locale":"en","enable_publishing":false,"allow_symbol_change":false,"save_image":false,"studies":["MASimple@tv-basicstudies","RSI@tv-basicstudies","Volume@tv-basicstudies","BB@tv-basicstudies"],"width":"100%","height":"100%"});}
        document.addEventListener('DOMContentLoaded',init);init();
        </script></body></html>
    """.trimIndent()

    Column(Modifier.fillMaxSize().background(colors.bg)) {
        Row(
            Modifier.fillMaxWidth().background(colors.bgSurface).padding(horizontal = 12.dp, vertical = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(Modifier.size(40.dp).clickableCard { navController.popBackStack() }, contentAlignment = Alignment.Center) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back", tint = colors.textPrimary)
            }
            Row(Modifier.weight(1f), horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
                Text(conf.name, color = colors.textPrimary, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                Box(Modifier.padding(start = 10.dp).clip(RoundedCornerShape(6.dp)).background(conf.color.copy(alpha = 0.10f)).padding(horizontal = 8.dp, vertical = 3.dp)) {
                    Text(conf.badge, color = conf.color, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
            }
            Box(Modifier.size(40.dp))
        }

        Box(Modifier.weight(1f)) {
            AndroidView(factory = { ctx ->
                WebView(ctx).apply {
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    webViewClient = WebViewClient()
                    setBackgroundColor(android.graphics.Color.TRANSPARENT)
                    loadDataWithBaseURL("https://www.tradingview.com", html, "text/html", "UTF-8", null)
                }
            }, modifier = Modifier.fillMaxSize())
        }

        Box(Modifier.fillMaxWidth().background(colors.bgSurface).padding(vertical = 10.dp), contentAlignment = Alignment.Center) {
            Text("Real-time chart powered by TradingView", color = colors.textMuted, fontSize = 11.sp, textAlign = TextAlign.Center)
        }
    }
}
