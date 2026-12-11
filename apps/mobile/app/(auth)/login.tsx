import { router } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Keyboard, Pressable, type TextInput } from "react-native";
import { AuthFooterLink, AuthShell, authErrorMessage, EMAIL_RE, FormNotice } from "@/components/auth/AuthShell";
import { CodeStep } from "@/components/auth/CodeStep";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Text } from "@/components/ui/Text";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { haptics } from "@/lib/haptics";

type Step = "email" | "code" | "password";

/**
 * Return to wherever sign-in was requested from. The keyboard is closed first
 * and the navigation waits a frame: popping the screen while a focused input
 * still holds the keyboard (the code step) could leave a blank screen.
 */
function finishSignIn() {
  Keyboard.dismiss();
  requestAnimationFrame(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/profile");
  });
}

/**
 * Sign in. Default is email + password; anyone can instead get a 6-digit
 * code by email via "Email me a sign-in code instead".
 */
export default function LoginScreen() {
  const { login } = useAuth();
  const passwordRef = useRef<TextInput>(null);
  const busy = useRef(false);
  const [step, setStep] = useState<Step>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [devCode, setDevCode] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState("");

  const trimmed = email.trim();
  const emailError = submitted
    ? !trimmed
      ? "Enter your email address"
      : !EMAIL_RE.test(trimmed)
        ? "That doesn't look like an email address"
        : null
    : null;
  const passwordError = submitted && step === "password" && !password ? "Enter your password" : null;

  const backToEmail = useCallback(() => {
    setStep("email");
    setFormError("");
  }, []);

  function switchTo(next: Step) {
    haptics.select();
    setSubmitted(false);
    setFormError("");
    setStep(next);
  }

  async function sendCode() {
    if (busy.current) return;
    setSubmitted(true);
    setFormError("");
    if (!EMAIL_RE.test(trimmed)) {
      haptics.warning();
      return;
    }
    busy.current = true;
    setLoading(true);
    try {
      const res = await api.requestLoginCode(trimmed);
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

  async function signInWithPassword() {
    if (busy.current) return; // no double submits (button + keyboard "go")
    setSubmitted(true);
    setFormError("");
    if (!EMAIL_RE.test(trimmed) || !password) {
      haptics.warning();
      return;
    }
    busy.current = true;
    setLoading(true);
    try {
      await login(trimmed, password);
      haptics.success();
      finishSignIn();
    } catch (err) {
      haptics.error();
      // Values stay as typed so the user can just correct and retry.
      setFormError(authErrorMessage(err, "That email and password don't match. Check them, or sign in with an email code instead."));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  if (step === "code") {
    return <CodeStep title="Check your email." email={trimmed} devCode={devCode} onBack={backToEmail} onSignedIn={finishSignIn} />;
  }

  const usingPassword = step === "password";

  return (
    <AuthShell
      stateKey={step}
      title="Welcome back."
      subtitle={
        usingPassword
          ? "Sign in with your email and password."
          : "Enter your email and we'll send you a code to sign in. No password needed."
      }
      footer={<AuthFooterLink prompt="New to CookRoots?" action="Create an account" onPress={() => router.replace("/(auth)/signup")} />}
    >
      {formError ? <FormNotice>{formError}</FormNotice> : null}
      <Input
        label="Email address"
        icon="mail-outline"
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        importantForAutofill="yes"
        returnKeyType={usingPassword ? "next" : "go"}
        submitBehavior={usingPassword ? "submit" : "blurAndSubmit"}
        onSubmitEditing={usingPassword ? () => passwordRef.current?.focus() : sendCode}
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          if (formError) setFormError("");
        }}
        error={emailError}
      />

      {usingPassword ? (
        <>
          <PasswordInput
            ref={passwordRef}
            label="Password"
            placeholder="Enter your password"
            autoComplete="current-password"
            textContentType="password"
            importantForAutofill="yes"
            returnKeyType="go"
            onSubmitEditing={signInWithPassword}
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              if (formError) setFormError("");
            }}
            error={passwordError}
          />
          <Pressable
            onPress={() => router.push({ pathname: "/(auth)/forgot-password", params: trimmed ? { email: trimmed } : {} })}
            accessibilityRole="link"
            className="-mt-2 min-h-[40px] justify-center self-end pl-3 active:opacity-60"
          >
            <Text variant="label" tone="primary">
              Forgot password?
            </Text>
          </Pressable>
          <Button size="lg" fullWidth className="mt-1" onPress={signInWithPassword} loading={loading}>
            {loading ? "Signing in…" : "Sign in"}
          </Button>
        </>
      ) : (
        <Button size="lg" fullWidth icon="mail-outline" className="mt-1" onPress={sendCode} loading={loading}>
          {loading ? "Sending code…" : "Continue with email"}
        </Button>
      )}

      <Pressable
        onPress={() => switchTo(usingPassword ? "email" : "password")}
        accessibilityRole="button"
        className="min-h-[44px] items-center justify-center active:opacity-60"
      >
        <Text variant="label" tone="primary">
          {usingPassword ? "Email me a sign-in code instead" : "Use password instead"}
        </Text>
      </Pressable>
    </AuthShell>
  );
}
