package com.rork.optionflow.ui.navigation

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Dashboard
import androidx.compose.material.icons.outlined.Insights
import androidx.compose.material.icons.outlined.Layers
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.WorkOutline
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.rork.optionflow.ui.AppViewModel
import com.rork.optionflow.ui.AuthViewModel
import com.rork.optionflow.ui.screens.analysis.AnalysisScreen
import com.rork.optionflow.ui.screens.auth.AuthScreen
import com.rork.optionflow.ui.screens.chart.ChartScreen
import com.rork.optionflow.ui.screens.dashboard.DashboardScreen
import com.rork.optionflow.ui.screens.options.OptionsChainScreen
import com.rork.optionflow.ui.screens.positions.PositionsScreen
import com.rork.optionflow.ui.screens.profile.ProfileScreen
import com.rork.optionflow.ui.screens.signals.SignalsScreen
import com.rork.optionflow.ui.theme.appColors

private data class TabItem(val route: String, val label: String, val icon: ImageVector)

private val tabs = listOf(
    TabItem("dashboard", "Dashboard", Icons.Outlined.Dashboard),
    TabItem("signals", "Signals", Icons.Outlined.Insights),
    TabItem("options", "Options", Icons.Outlined.Layers),
    TabItem("positions", "Positions", Icons.Outlined.WorkOutline),
    TabItem("profile", "Profile", Icons.Outlined.Person),
)

@Composable
fun AppNavigation(authViewModel: AuthViewModel, appViewModel: AppViewModel) {
    val authState by authViewModel.state.collectAsState()
    val colors = appColors

    when {
        authState.isLoading -> {
            Box(Modifier.fillMaxSize().padding(0.dp), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = colors.primary)
            }
        }
        authState.user == null -> {
            AuthScreen(authViewModel = authViewModel)
        }
        else -> {
            MainShell(appViewModel = appViewModel, authViewModel = authViewModel)
        }
    }
}

@Composable
private fun MainShell(appViewModel: AppViewModel, authViewModel: AuthViewModel) {
    val navController = rememberNavController()
    val colors = appColors
    val backStack by navController.currentBackStackEntryAsState()
    val currentRoute = backStack?.destination?.route
    val showBar = currentRoute in tabs.map { it.route }

    Scaffold(
        containerColor = colors.bg,
        bottomBar = {
            AnimatedVisibility(visible = showBar) {
                NavigationBar(
                    containerColor = colors.bgSurface,
                    tonalElevation = 0.dp,
                ) {
                    tabs.forEach { tab ->
                        val selected = currentRoute == tab.route
                        NavigationBarItem(
                            selected = selected,
                            onClick = {
                                if (!selected) navController.navigate(tab.route) {
                                    popUpTo("dashboard") { saveState = true }
                                    launchSingleTop = true
                                    restoreState = true
                                }
                            },
                            icon = { Icon(tab.icon, contentDescription = tab.label) },
                            label = { Text(tab.label) },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = colors.primary,
                                selectedTextColor = colors.primary,
                                unselectedIconColor = colors.textMuted,
                                unselectedTextColor = colors.textMuted,
                                indicatorColor = colors.primary.copy(alpha = 0.12f),
                            ),
                        )
                    }
                }
            }
        }
    ) { padding ->
        NavHost(
            navController = navController,
            startDestination = "dashboard",
            modifier = Modifier.padding(padding),
        ) {
            composable("dashboard") { DashboardScreen(appViewModel, navController) }
            composable("signals") { SignalsScreen(appViewModel) }
            composable("options") { OptionsChainScreen(appViewModel, navController) }
            composable("positions") { PositionsScreen(appViewModel, navController) }
            composable("profile") { ProfileScreen(appViewModel, authViewModel) }
            composable("analysis") { AnalysisScreen(appViewModel, navController) }
            composable("chart/{coinId}") { entry ->
                ChartScreen(coinId = entry.arguments?.getString("coinId") ?: "bitcoin", navController = navController)
            }
        }
    }
}
