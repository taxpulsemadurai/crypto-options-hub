package com.rork.optionflow.data

/** Static configuration values mirrored from the Expo app's public env vars. */
object AppConfig {
    const val RORK_APP_KEY = "rpk_fmitleermblyf3k4ykkr2ktylcojvzps"
    const val RORK_AUTH_URL = "https://api.rork.com"
    const val PROJECT_ID = "f3bb52cdks5pf8s1o5bd2"

    /** Deep-link scheme registered in the manifest for the OAuth callback. */
    const val AUTH_SCHEME = "rork-f3bb52cdks5pf8s1o5bd2"
    const val AUTH_CALLBACK_PATH = "auth/callback"
    const val AUTH_REDIRECT_URI = "$AUTH_SCHEME://$AUTH_CALLBACK_PATH"
}
