import { router } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { View, type TextInput } from "react-native";
import { AuthFooterLink, AuthShell, authErrorMessage, EMAIL_RE, FormNotice, MIN_NAME } from "@/components/auth/AuthShell";
import { CodeStep } from "@/components/auth/CodeStep";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { api } from "@/lib/api";
import { haptics } from "@/lib/haptics";
import { openPrivacyPolicy } from "@/lib/links";
import { useToast } from "@/lib/toast-context";

/**
 * Create an account, passwordless: name + email → 6-digit emailed code. The
 * code proves the email is theirs, so the new account starts verified. If the
 * email already has an account, the same code simply signs them in.
 */
export default function SignupScreen() {
  const toast = useToast();
  const emailRef = useRef<TextInput>(null);
  const busy = useRef(false);
  const [step, setStep] = useState<"details" | "code">("details");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [devCode, setDevCode] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState("");

  const trimmedName = name.trim();
  const trimmedEmail = email.trim();
  const nameOk = trimmedName.length >= MIN_NAME;
  const emailOk = EMAIL_RE.test(trimmedEmail);

  const nameError = submitted && !nameOk ? (trimmedName ? `Use at least ${MIN_NAME} characters` : "Tell us what to call you") : null;
  const emailError = submitted && !emailOk ? (trimmedEmail ? "That doesn't look like an email address" : "Enter your email address") : null;

  const backToDetails = useCallback(() => setStep("details"), []);

  async function sendCode() {
    if (busy.current) return;
    setSubmitted(true);
    setFormError("");
    if (!nameOk || !emailOk) {
      haptics.warning();
      return;
    }
    busy.current = true;
    setLoading(true);
    try {
      const res = await api.requestLoginCode(trimmedEmail, trimmedName);
      haptics.success();
      setDevCode(res.devCode);
      setStep("code");
    } catch (err) {
      haptics.error();
      setFormError(authErrorMessage(err, err instanceof Error && err.message ? err.message : "We couldn't send a code just now. Please try again."));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  function finish() {
    toast.success(`Welcome to CookRoots, ${trimmedName.split(" ")[0]}!`);
    // Let the code step release the keyboard before this screen closes.
    requestAnimationFrame(() => {
      if (router.canGoBack()) router.back();
      else router.replace("/(tabs)/profile");
    });
  }

  if (step === "code") {
    return (
      <CodeStep
        title="One last step."
        email={trimmedEmail}
        name={trimmedName}
        devCode={devCode}
        onBack={backToDetails}
        onSignedIn={finish}
      />
    );
  }

  return (
    <AuthShell
      stateKey="details"
      title="Your kitchen stories start here."
      subtitle="Save family favourites, share your recipes, and discover food traditions from around the world."
      footer={<AuthFooterLink prompt="Already part of CookRoots?" action="Sign in" onPress={() => router.replace("/(auth)/login")} />}
    >
      {formError ? <FormNotice>{formError}</FormNotice> : null}
      <Input
        label="Your name"
        icon="person-outline"
        placeholder="How should we display your name?"
        hint="This name will appear on your profile and recipes."
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        importantForAutofill="yes"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => emailRef.current?.focus()}
        value={name}
        onChangeText={(v) => {
          setName(v);
          if (formError) setFormError("");
        }}
        maxLength={80}
        error={nameError}
      />
      <Input
        ref={emailRef}
        label="Email address"
        icon="mail-outline"
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        importantForAutofill="yes"
        returnKeyType="go"
        onSubmitEditing={sendCode}
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          if (formError) setFormError("");
        }}
        error={emailError}
      />
      <View className="flex-row items-start gap-2">
        <Icon name="shield-checkmark-outline" size={15} color="muted" />
        <Text variant="caption" tone="muted" className="flex-1">
          No password to remember. We'll email you a 6-digit code to confirm it's you. See how we handle your data in our{" "}
          <Text variant="caption" tone="primary" className="underline" onPress={openPrivacyPolicy} accessibilityRole="link">
            privacy policy
          </Text>
          .
        </Text>
      </View>
      <Button size="lg" fullWidth icon="mail-outline" className="mt-1" onPress={sendCode} loading={loading}>
        {loading ? "Sending code…" : "Create my account"}
      </Button>
    </AuthShell>
  );
}
