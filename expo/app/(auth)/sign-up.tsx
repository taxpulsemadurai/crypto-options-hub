import { useState, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { ArrowRight, ArrowLeft, Check, User, Mail, Phone, MapPin, Calendar, Lock, AtSign } from "lucide-react-native";
import { useAuth } from "@/hooks/useAuth";
import type { SignUpData } from "@/hooks/useAuth";
import colors from "@/constants/colors";

type Step = 1 | 2;

export default function SignUpScreen() {
  const { signUp, isSigningIn, error, clearError } = useAuth();
  const router = useRouter();

  const [step, setStep] = useState<Step>(1);

  // Page 1 fields
  const [fullName, setFullName] = useState("");
  const [profileName, setProfileName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [dob, setDob] = useState("");
  const [country, setCountry] = useState("");

  // Page 2 fields
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // ─── Validation ────────────────────────────────────────────

  const validateStep1 = useCallback((): boolean => {
    if (!fullName.trim()) {
      Alert.alert("Required", "Please enter your full name.");
      return false;
    }
    if (!profileName.trim()) {
      Alert.alert("Required", "Please enter your profile name.");
      return false;
    }
    if (!email.trim() || !email.includes("@")) {
      Alert.alert("Required", "Please enter a valid email address.");
      return false;
    }
    if (!mobile.trim()) {
      Alert.alert("Required", "Please enter your mobile number.");
      return false;
    }
    if (!dob.trim()) {
      Alert.alert("Required", "Please enter your date of birth.");
      return false;
    }
    if (!country.trim()) {
      Alert.alert("Required", "Please enter your country.");
      return false;
    }
    return true;
  }, [fullName, profileName, email, mobile, dob, country]);

  const validateStep2 = useCallback((): boolean => {
    if (!username.trim() || username.trim().length < 3) {
      Alert.alert("Required", "User ID must be at least 3 characters.");
      return false;
    }
    if (!password || password.length < 6) {
      Alert.alert("Required", "Password must be at least 6 characters.");
      return false;
    }
    if (password !== confirmPassword) {
      Alert.alert("Mismatch", "Passwords do not match.");
      return false;
    }
    return true;
  }, [username, password, confirmPassword]);

  // ─── Handlers ──────────────────────────────────────────────

  const handleNext = useCallback(() => {
    clearError();
    if (validateStep1()) {
      setStep(2);
    }
  }, [clearError, validateStep1]);

  const handleBack = useCallback(() => {
    clearError();
    setStep(1);
  }, [clearError]);

  const handleSignUp = useCallback(async () => {
    clearError();
    if (!validateStep2()) return;

    const data: SignUpData = {
      fullName: fullName.trim(),
      profileName: profileName.trim(),
      email: email.trim().toLowerCase(),
      mobile: mobile.trim(),
      dob: dob.trim(),
      country: country.trim(),
      username: username.trim().toLowerCase(),
      password,
    };

    await signUp(data);
  }, [clearError, validateStep2, signUp, fullName, profileName, email, mobile, dob, country, username, password]);

  // ─── Render ────────────────────────────────────────────────

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <TouchableOpacity style={styles.backLink} onPress={() => router.back()}>
          <ArrowLeft size={20} color={colors.textSecondary} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Create Account</Text>
        {step === 1 ? (
          <Text style={styles.subtitle}>Step 1 of 2 — Personal Information</Text>
        ) : (
          <Text style={styles.subtitle}>Step 2 of 2 — Choose your credentials</Text>
        )}

        {/* Progress indicator */}
        <View style={styles.progressRow}>
          <View style={[styles.progressStep, step >= 1 && styles.progressStepActive]}>
            <Text style={[styles.progressStepText, step >= 1 && styles.progressStepTextActive]}>1</Text>
          </View>
          <View style={[styles.progressLine, step >= 2 && styles.progressLineActive]} />
          <View style={[styles.progressStep, step >= 2 && styles.progressStepActive]}>
            <Text style={[styles.progressStepText, step >= 2 && styles.progressStepTextActive]}>2</Text>
          </View>
        </View>

        {/* Error */}
        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Page 1 — Personal Info */}
        {step === 1 && (
          <View style={styles.formSection}>
            <InputField icon={<User size={18} color={colors.textMuted} />} label="Full Name" value={fullName} onChangeText={setFullName} placeholder="John Doe" autoCapitalize="words" />
            <InputField icon={<AtSign size={18} color={colors.textMuted} />} label="Profile Name" value={profileName} onChangeText={setProfileName} placeholder="TraderJoe" autoCapitalize="none" />
            <InputField icon={<Mail size={18} color={colors.textMuted} />} label="Email ID" value={email} onChangeText={setEmail} placeholder="john@example.com" keyboardType="email-address" autoCapitalize="none" />
            <InputField icon={<Phone size={18} color={colors.textMuted} />} label="Mobile Number" value={mobile} onChangeText={setMobile} placeholder="+1 234 567 8900" keyboardType="phone-pad" />
            <InputField icon={<Calendar size={18} color={colors.textMuted} />} label="Date of Birth" value={dob} onChangeText={setDob} placeholder="YYYY-MM-DD" />
            <InputField icon={<MapPin size={18} color={colors.textMuted} />} label="Country" value={country} onChangeText={setCountry} placeholder="United States" autoCapitalize="words" />

            <TouchableOpacity style={styles.nextButton} onPress={handleNext} activeOpacity={0.85}>
              <Text style={styles.nextButtonText}>Next</Text>
              <ArrowRight size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        )}

        {/* Page 2 — Credentials */}
        {step === 2 && (
          <View style={styles.formSection}>
            <InputField icon={<AtSign size={18} color={colors.textMuted} />} label="Choose a User ID" value={username} onChangeText={(t) => setUsername(t.toLowerCase().replace(/[^a-z0-9_]/g, ""))} placeholder="traderjoe" autoCapitalize="none" autoCorrect={false} />
            <Text style={styles.fieldHint}>This will be your unique login ID. Only letters, numbers, and underscores.</Text>

            <InputField icon={<Lock size={18} color={colors.textMuted} />} label="Create Password" value={password} onChangeText={setPassword} placeholder="Min. 6 characters" secureTextEntry autoCapitalize="none" />
            <InputField icon={<Lock size={18} color={colors.textMuted} />} label="Confirm Password" value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Re-enter your password" secureTextEntry autoCapitalize="none" />

            <View style={styles.trialInfo}>
              <Check size={16} color={colors.green} />
              <Text style={styles.trialInfoText}>You'll get a 24-hour free trial with full access to all features.</Text>
            </View>

            <View style={styles.step2Buttons}>
              <TouchableOpacity style={styles.backButton} onPress={handleBack} activeOpacity={0.7} disabled={isSigningIn}>
                <ArrowLeft size={18} color={colors.textSecondary} />
                <Text style={styles.backButtonText}>Back</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.nextButton, styles.signUpSubmit, isSigningIn && styles.buttonDisabled]} onPress={handleSignUp} activeOpacity={0.85} disabled={isSigningIn}>
                {isSigningIn ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <Text style={styles.nextButtonText}>Create Account</Text>
                    <Check size={20} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ─── Input Field Component ────────────────────────────────────

function InputField({
  icon,
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry = false,
  keyboardType,
  autoCapitalize,
  autoCorrect,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  secureTextEntry?: boolean;
  keyboardType?: "default" | "email-address" | "phone-pad";
  autoCapitalize?: "none" | "words" | "sentences";
  autoCorrect?: boolean;
}) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>{label}</Text>
      <View style={styles.inputRow}>
        {icon}
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize ?? "none"}
          autoCorrect={autoCorrect ?? false}
          spellCheck={false}
        />
      </View>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: 24,
    paddingTop: 16,
    paddingBottom: 60,
  },

  // Header
  backLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 16,
    alignSelf: "flex-start",
  },
  backText: {
    fontSize: 15,
    color: colors.textSecondary,
    fontWeight: "500",
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.textPrimary,
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 20,
  },

  // Progress
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
  },
  progressStep: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.bgHighlight,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.border,
  },
  progressStepActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  progressStepText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.textMuted,
  },
  progressStepTextActive: {
    color: "#FFFFFF",
  },
  progressLine: {
    flex: 1,
    height: 2,
    backgroundColor: colors.border,
    marginHorizontal: 8,
  },
  progressLineActive: {
    backgroundColor: colors.primary,
  },

  // Error
  errorBox: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.redLight,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.red + "20",
    marginBottom: 16,
  },
  errorText: {
    color: colors.red,
    fontSize: 13,
    fontWeight: "500",
  },

  // Form
  formSection: {
    gap: 2,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.textSecondary,
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === "ios" ? 14 : 10,
    borderRadius: 14,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: colors.textPrimary,
    fontWeight: "500",
    padding: 0,
  },
  fieldHint: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: -10,
    marginBottom: 16,
    paddingLeft: 4,
  },

  // Buttons
  nextButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: colors.primary,
    marginTop: 8,
    ...Platform.select({
      ios: {
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
      android: { elevation: 4 },
    }),
  },
  nextButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: -0.2,
  },
  signUpSubmit: {
    flex: 1,
  },
  buttonDisabled: {
    opacity: 0.6,
  },

  // Step 2 specific
  step2Buttons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 16,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  backButtonText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  trialInfo: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingHorizontal: 4,
    paddingVertical: 12,
  },
  trialInfoText: {
    flex: 1,
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
});
