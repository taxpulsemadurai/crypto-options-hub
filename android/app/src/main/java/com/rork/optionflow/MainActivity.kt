package com.rork.optionflow

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import com.rork.optionflow.data.AppConfig
import com.rork.optionflow.ui.AppViewModel
import com.rork.optionflow.ui.AuthViewModel
import com.rork.optionflow.ui.ThemeMode
import com.rork.optionflow.ui.navigation.AppNavigation
import com.rork.optionflow.ui.theme.AppTheme

class MainActivity : ComponentActivity() {
    private val authViewModel: AuthViewModel by viewModels()
    private val appViewModel: AppViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        handleIntent(intent)
        setContent {
            val theme by appViewModel.theme.collectAsState()
            AppTheme(darkTheme = theme == ThemeMode.DARK) {
                AppNavigation(authViewModel = authViewModel, appViewModel = appViewModel)
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntent(intent)
    }

    private fun handleIntent(intent: Intent?) {
        val data = intent?.data ?: return
        if (data.scheme == AppConfig.AUTH_SCHEME && data.host == "auth") {
            authViewModel.handleRedirect(data)
        }
    }
}
