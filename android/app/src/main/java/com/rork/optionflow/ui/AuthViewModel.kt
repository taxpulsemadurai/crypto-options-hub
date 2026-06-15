package com.rork.optionflow.ui

import android.app.Application
import android.net.Uri
import androidx.browser.customtabs.CustomTabsIntent
import androidx.browser.customtabs.CustomTabColorSchemeParams
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.rork.optionflow.data.AppConfig
import com.rork.optionflow.data.AuthRepository
import com.rork.optionflow.data.AuthUser
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

data class AuthUiState(
    val user: AuthUser? = null,
    val isLoading: Boolean = true,
    val isSigningIn: Boolean = false,
    val error: String? = null,
)

class AuthViewModel(app: Application) : AndroidViewModel(app) {
    private val ctx get() = getApplication<Application>()

    private val _state = MutableStateFlow(AuthUiState())
    val state: StateFlow<AuthUiState> = _state.asStateFlow()

    private var codeVerifier: String? = null

    init {
        checkAuth()
    }

    private fun checkAuth() {
        viewModelScope.launch {
            val token = AuthRepository.accessToken(ctx)
            val user = token?.let { AuthRepository.userFromToken(it) }
            if (user != null) {
                _state.value = _state.value.copy(user = user, isLoading = false)
            } else {
                val refreshed = AuthRepository.refresh(ctx)
                _state.value = _state.value.copy(user = refreshed, isLoading = false)
            }
        }
    }

    fun clearError() { _state.value = _state.value.copy(error = null) }

    /** Builds the provider auth_url and launches a browser (Custom Tab). */
    fun signIn(provider: String) {
        if (_state.value.isSigningIn) return
        _state.value = _state.value.copy(isSigningIn = true, error = null)
        viewModelScope.launch {
            runCatching {
                val verifier = AuthRepository.generateCodeVerifier()
                codeVerifier = verifier
                val challenge = AuthRepository.codeChallenge(verifier)
                AuthRepository.initiate(provider, challenge)
            }.onSuccess { authUrl ->
                if (authUrl == null) {
                    _state.value = _state.value.copy(isSigningIn = false, error = "Sign in failed. Please try again.")
                    return@onSuccess
                }
                openBrowser(authUrl)
            }.onFailure {
                _state.value = _state.value.copy(isSigningIn = false, error = it.message ?: "Sign in failed")
            }
        }
    }

    /** Opens the OAuth URL in Chrome Custom Tabs with a dark toolbar that matches
     *  the app theme. Falls back to the default browser if Chrome is unavailable. */
    private fun openBrowser(url: String) {
        runCatching {
            val params = CustomTabColorSchemeParams.Builder()
                .setToolbarColor(0xFF1A1D2E.toInt())
                .build()
            val intent = CustomTabsIntent.Builder()
                .setDefaultColorSchemeParams(params)
                .setShowTitle(true)
                .build()
            intent.launchUrl(ctx, Uri.parse(url))
        }.onFailure {
            _state.value = _state.value.copy(isSigningIn = false, error = "Could not open browser.")
        }
    }

    /** Called from MainActivity when the OAuth deep link returns with ?code=… */
    fun handleRedirect(uri: Uri) {
        val code = uri.getQueryParameter("code") ?: run {
            _state.value = _state.value.copy(isSigningIn = false, error = "No authorization code received")
            return
        }
        val verifier = codeVerifier ?: run {
            _state.value = _state.value.copy(isSigningIn = false, error = "Sign in session expired. Try again.")
            return
        }
        viewModelScope.launch {
            runCatching { AuthRepository.exchangeCode(ctx, code, verifier) }
                .onSuccess { user ->
                    codeVerifier = null
                    if (user != null) _state.value = _state.value.copy(user = user, isSigningIn = false, error = null)
                    else _state.value = _state.value.copy(isSigningIn = false, error = "Sign in failed")
                }
                .onFailure {
                    _state.value = _state.value.copy(isSigningIn = false, error = it.message ?: "Sign in failed")
                }
        }
    }

    fun cancelSigningIn() {
        if (_state.value.isSigningIn) _state.value = _state.value.copy(isSigningIn = false)
    }

    fun signOut() {
        AuthRepository.clearTokens(ctx)
        _state.value = _state.value.copy(user = null)
    }
}
