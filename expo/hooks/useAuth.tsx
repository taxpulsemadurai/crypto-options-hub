import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import { supabase } from "@/lib/supabase";

const SESSION_KEY = "user_session_id";

// ─── Types ─────────────────────────────────────────────────────

export type SubscriptionStatus = "free_trial" | "monthly" | "yearly" | "expired";

export interface User {
  id: string;
  username: string;
  fullName: string;
  profileName: string;
  email: string;
  mobile: string | null;
  dob: string | null;
  country: string | null;
  subscriptionStatus: SubscriptionStatus;
  trialExpiresAt: string | null;
  createdAt: string;
}

export interface SignUpData {
  fullName: string;
  profileName: string;
  email: string;
  mobile: string;
  dob: string;
  country: string;
  username: string;
  password: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isSigningIn: boolean;
  error: string | null;
  signIn: (username: string, password: string) => Promise<void>;
  signUp: (data: SignUpData) => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

// ─── Crypto helpers ────────────────────────────────────────────

function generateSalt(): string {
  const bytes = Crypto.getRandomBytes(16);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function hashPassword(password: string, salt: string): Promise<string> {
  return await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    salt + password,
  );
}

// ─── Row → User mapping ────────────────────────────────────────

function mapRowToUser(row: Record<string, unknown>): User {
  return {
    id: row.id as string,
    username: row.username as string,
    fullName: row.full_name as string,
    profileName: row.profile_name as string,
    email: row.email as string,
    mobile: (row.mobile as string) ?? null,
    dob: (row.dob as string) ?? null,
    country: (row.country as string) ?? null,
    subscriptionStatus: (row.subscription_status as SubscriptionStatus) ?? "free_trial",
    trialExpiresAt: (row.trial_expires_at as string) ?? null,
    createdAt: row.created_at as string,
  };
}

// ─── Provider ──────────────────────────────────────────────────

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mountedRef = useRef(true);

  function clearError() {
    setError(null);
  }

  // ─── Initial session check ───────────────────────────────────
  // On mount, read the stored user ID from SecureStore and fetch
  // the full user row from Supabase.

  useEffect(() => {
    (async () => {
      try {
        const storedId = await SecureStore.getItemAsync(SESSION_KEY);
        if (!storedId) {
          if (mountedRef.current) setIsLoading(false);
          return;
        }

        const { data, error: fetchErr } = await supabase
          .from("users")
          .select("*")
          .eq("id", storedId)
          .single();

        if (fetchErr || !data) {
          await SecureStore.deleteItemAsync(SESSION_KEY);
          if (mountedRef.current) setIsLoading(false);
          return;
        }

        if (mountedRef.current) {
          setUser(mapRowToUser(data));
          setIsLoading(false);
        }
      } catch (err) {
        console.error("Session restore failed:", err);
        if (mountedRef.current) setIsLoading(false);
      }
    })();
  }, []);

  // ─── Sign Up ─────────────────────────────────────────────────
  // Multi-step sign-up: receives all form data, hashes the password,
  // inserts a new row into the `users` table with a 24h trial.

  const signUp = useCallback(async (formData: SignUpData) => {
    if (mountedRef.current) {
      setIsSigningIn(true);
      setError(null);
    }

    try {
      // Check if username or email already taken
      const { data: existing } = await supabase
        .from("users")
        .select("id")
        .or(`username.eq.${formData.username},email.eq.${formData.email}`)
        .maybeSingle();

      if (existing) {
        if (mountedRef.current) {
          setError("Username or email is already taken. Please choose another.");
          setIsSigningIn(false);
        }
        return;
      }

      const salt = generateSalt();
      const passwordHash = await hashPassword(formData.password, salt);

      const trialExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

      const { data: newUser, error: insertErr } = await supabase
        .from("users")
        .insert({
          full_name: formData.fullName,
          profile_name: formData.profileName,
          email: formData.email,
          mobile: formData.mobile || null,
          dob: formData.dob || null,
          country: formData.country || null,
          username: formData.username,
          password_hash: passwordHash,
          salt,
          subscription_status: "free_trial",
          trial_expires_at: trialExpiresAt,
        })
        .select("*")
        .single();

      if (insertErr) {
        console.error("Sign-up insert failed:", insertErr);
        if (mountedRef.current) {
          setError(insertErr.message || "Sign up failed. Please try again.");
          setIsSigningIn(false);
        }
        return;
      }

      if (!newUser) {
        if (mountedRef.current) {
          setError("Sign up failed. Please try again.");
          setIsSigningIn(false);
        }
        return;
      }

      await SecureStore.setItemAsync(SESSION_KEY, newUser.id);

      if (mountedRef.current) {
        setUser(mapRowToUser(newUser));
        setError(null);
        setIsSigningIn(false);
      }
    } catch (err) {
      console.error("Sign-up error:", err);
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : "Sign up failed");
        setIsSigningIn(false);
      }
    }
  }, []);

  // ─── Sign In ─────────────────────────────────────────────────
  // Look up the user by username, verify the password hash,
  // and check trial expiry status.

  const signIn = useCallback(async (username: string, password: string) => {
    if (mountedRef.current) {
      setIsSigningIn(true);
      setError(null);
    }

    try {
      const { data: row, error: fetchErr } = await supabase
        .from("users")
        .select("*")
        .eq("username", username)
        .maybeSingle();

      if (fetchErr) {
        console.error("Sign-in fetch failed:", fetchErr);
        if (mountedRef.current) {
          setError("Sign in failed. Please try again.");
          setIsSigningIn(false);
        }
        return;
      }

      if (!row) {
        if (mountedRef.current) {
          setError("Invalid username or password.");
          setIsSigningIn(false);
        }
        return;
      }

      const expectedHash = await hashPassword(password, row.salt as string);

      if (expectedHash !== row.password_hash) {
        if (mountedRef.current) {
          setError("Invalid username or password.");
          setIsSigningIn(false);
        }
        return;
      }

      // Check trial expiry
      const status = row.subscription_status as string;
      const trialExpires = row.trial_expires_at as string | null;

      if (status === "free_trial" && trialExpires) {
        const now = new Date();
        const expiresAt = new Date(trialExpires);
        if (now >= expiresAt) {
          // Trial expired — update status
          await supabase
            .from("users")
            .update({ subscription_status: "expired" })
            .eq("id", row.id);

          const updatedUser = mapRowToUser({ ...row, subscription_status: "expired" });
          await SecureStore.setItemAsync(SESSION_KEY, row.id as string);
          if (mountedRef.current) {
            setUser(updatedUser);
            setError(null);
            setIsSigningIn(false);
          }
          return;
        }
      }

      await SecureStore.setItemAsync(SESSION_KEY, row.id as string);

      if (mountedRef.current) {
        setUser(mapRowToUser(row));
        setError(null);
        setIsSigningIn(false);
      }
    } catch (err) {
      console.error("Sign-in error:", err);
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : "Sign in failed");
        setIsSigningIn(false);
      }
    }
  }, []);

  // ─── Sign Out ────────────────────────────────────────────────

  const signOut = useCallback(async () => {
    await SecureStore.deleteItemAsync(SESSION_KEY);
    if (mountedRef.current) setUser(null);
  }, []);

  // ─── Cleanup ─────────────────────────────────────────────────

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, isSigningIn, error, signIn, signUp, signOut, clearError }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
