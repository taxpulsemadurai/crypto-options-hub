package com.rork.optionflow.data

import android.content.Context
import android.util.Base64
import io.ktor.client.HttpClient
import io.ktor.client.engine.android.Android
import io.ktor.client.plugins.HttpTimeout
import io.ktor.client.request.header
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.contentType
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.add
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import java.security.MessageDigest
import java.security.SecureRandom

data class AuthUser(val id: String, val email: String, val name: String?, val picture: String?)

/** Rork OAuth (PKCE) repository mirroring the Expo `hooks/useAuth.tsx`. */
object AuthRepository {
    private const val PREFS = "auth_prefs"
    private const val KEY_ACCESS = "access_token"
    private const val KEY_REFRESH = "refresh_token"

    private val json = Json { ignoreUnknownKeys = true }
    private val client = HttpClient(Android) {
        install(HttpTimeout) { requestTimeoutMillis = 20_000; connectTimeoutMillis = 12_000 }
    }

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun accessToken(ctx: Context): String? = prefs(ctx).getString(KEY_ACCESS, null)
    fun refreshTokenValue(ctx: Context): String? = prefs(ctx).getString(KEY_REFRESH, null)

    fun storeTokens(ctx: Context, access: String, refresh: String?) {
        prefs(ctx).edit().apply {
            putString(KEY_ACCESS, access)
            if (refresh != null) putString(KEY_REFRESH, refresh)
        }.apply()
    }

    fun clearTokens(ctx: Context) {
        prefs(ctx).edit().remove(KEY_ACCESS).remove(KEY_REFRESH).apply()
    }

    // ─── PKCE ────────────────────────────────────────────────────
    fun generateCodeVerifier(): String {
        val bytes = ByteArray(32)
        SecureRandom().nextBytes(bytes)
        return Base64.encodeToString(bytes, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
    }

    fun codeChallenge(verifier: String): String {
        // Expo hashes the verifier string (hex digest) then base64url-encodes the bytes.
        val hexDigest = sha256Hex(verifier)
        val bytes = ByteArray(hexDigest.length / 2) {
            ((Character.digit(hexDigest[it * 2], 16) shl 4) + Character.digit(hexDigest[it * 2 + 1], 16)).toByte()
        }
        return Base64.encodeToString(bytes, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
    }

    private fun sha256Hex(input: String): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(input.toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }
    }

    // ─── OAuth endpoints ─────────────────────────────────────────

    /** Returns the provider auth_url to open in a browser, or null on failure. */
    suspend fun initiate(provider: String, challenge: String): String? {
        val body = buildJsonObject {
            put("app_key", AppConfig.RORK_APP_KEY)
            put("provider", provider)
            put("code_challenge", challenge)
            put("target", "rn")
            put("env", "native")
        }
        val resp = client.post("${AppConfig.RORK_AUTH_URL}/oauth/initiate") {
            contentType(ContentType.Application.Json)
            setBody(body.toString())
        }
        val text = resp.bodyAsText()
        return runCatching { json.parseToJsonElement(text).jsonObject["auth_url"]?.jsonPrimitive?.content }.getOrNull()
    }

    /** Exchanges an authorization code for tokens; returns the signed-in user. */
    suspend fun exchangeCode(ctx: Context, code: String, verifier: String): AuthUser? {
        val body = buildJsonObject {
            put("app_key", AppConfig.RORK_APP_KEY)
            put("code", code)
            put("code_verifier", verifier)
        }
        val resp = client.post("${AppConfig.RORK_AUTH_URL}/oauth/token") {
            contentType(ContentType.Application.Json)
            setBody(body.toString())
        }
        val text = resp.bodyAsText()
        val obj = runCatching { json.parseToJsonElement(text).jsonObject }.getOrNull() ?: return null
        val access = obj["access_token"]?.jsonPrimitive?.content ?: return null
        val refresh = obj["refresh_token"]?.jsonPrimitive?.content
        storeTokens(ctx, access, refresh)
        return obj["user"]?.let { parseUser(it.jsonObject) } ?: userFromToken(access)
    }

    suspend fun refresh(ctx: Context): AuthUser? {
        val stored = refreshTokenValue(ctx) ?: return null
        val body = buildJsonObject {
            put("app_key", AppConfig.RORK_APP_KEY)
            put("refresh_token", stored)
        }
        val resp = client.post("${AppConfig.RORK_AUTH_URL}/oauth/refresh") {
            contentType(ContentType.Application.Json)
            setBody(body.toString())
        }
        if (resp.status.value !in 200..299) { clearTokens(ctx); return null }
        val obj = runCatching { json.parseToJsonElement(resp.bodyAsText()).jsonObject }.getOrNull() ?: return null
        val access = obj["access_token"]?.jsonPrimitive?.content ?: return null
        storeTokens(ctx, access, null)
        return userFromToken(access)
    }

    private fun parseUser(obj: JsonObject): AuthUser = AuthUser(
        id = obj["id"]?.jsonPrimitive?.content ?: obj["sub"]?.jsonPrimitive?.content ?: "",
        email = obj["email"]?.jsonPrimitive?.content ?: "",
        name = obj["name"]?.jsonPrimitive?.content,
        picture = obj["picture"]?.jsonPrimitive?.content,
    )

    /** Decodes a JWT payload into a user (null if expired/invalid). */
    fun userFromToken(token: String): AuthUser? {
        return runCatching {
            val parts = token.split(".")
            if (parts.size != 3) return null
            val payloadJson = String(Base64.decode(parts[1], Base64.URL_SAFE or Base64.NO_PADDING), Charsets.UTF_8)
            val obj = json.parseToJsonElement(payloadJson).jsonObject
            val exp = obj["exp"]?.jsonPrimitive?.content?.toLongOrNull()
            if (exp != null && exp * 1000 < System.currentTimeMillis()) return null
            parseUser(obj)
        }.getOrNull()
    }
}
