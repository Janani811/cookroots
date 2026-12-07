import { router } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, type TextInput } from "react-native";
import {
  AuthFooterLink,
  AuthShell,
  authErrorMessage,
  EMAIL_RE,
  FormNotice,
} from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Text } from "@/components/ui/Text";
import { useAuth } from "@/lib/auth-context";
import { haptics } from "@/lib/haptics";

export default function LoginScreen() {
  const { login } = useAuth();
  const passwordRef = useRef<TextInput>(null);
  const busy = useRef(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
  const passwordError = submitted && !password ? "Enter your password" : null;

  async function handleLogin() {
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
      // Return to wherever sign-in was requested from.
      if (router.canGoBack()) router.back();
      else router.replace("/(tabs)/profile");
    } catch (err) {
      haptics.error();
      // Values stay as typed so the user can just correct and retry.
      setFormError(
        authErrorMessage(
          err,
          "That email and password don't match. Check them and try again.",
        ),
      );
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Welcome back."
      subtitle="Your favourite recipes and kitchen stories are waiting."
      footer={
        <AuthFooterLink
          prompt="New to CookRoots?"
          action="Create an account"
          onPress={() => router.replace("/(auth)/signup")}
        />
      }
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
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          if (formError) setFormError("");
        }}
        error={emailError}
      />
      <PasswordInput
        ref={passwordRef}
        label="Password"
        placeholder="Enter your password"
        autoComplete="current-password"
        textContentType="password"
        importantForAutofill="yes"
        returnKeyType="go"
        onSubmitEditing={handleLogin}
        value={password}
        onChangeText={(v) => {
          setPassword(v);
          if (formError) setFormError("");
        }}
        error={passwordError}
      />
      <Pressable
        onPress={() =>
          router.push({
            pathname: "/(auth)/forgot-password",
            params: trimmed ? { email: trimmed } : {},
          })
        }
        accessibilityRole="link"
        className="-mt-2 min-h-[40px] justify-center self-end pl-3 active:opacity-60"
      >
        <Text variant="label" tone="primary">
          Forgot password?
        </Text>
      </Pressable>
      <Button
        size="lg"
        fullWidth
        className="mt-1"
        onPress={handleLogin}
        loading={loading}
      >
        {loading ? "Signing in…" : "Sign in"}
      </Button>
    </AuthShell>
  );
}
