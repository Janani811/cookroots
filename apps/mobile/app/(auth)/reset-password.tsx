import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, type TextInput } from "react-native";
import {
  AuthShell,
  FormNotice,
  MIN_PASSWORD,
} from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/Button";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Text } from "@/components/ui/Text";
import { api } from "@/lib/api";
import { haptics } from "@/lib/haptics";

export default function ResetPasswordScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const confirmRef = useRef<TextInput>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => router.replace("/(auth)/login"), 1500);
    return () => clearTimeout(t);
  }, [done]);

  const passwordError =
    submitted && password.length < MIN_PASSWORD
      ? `Use at least ${MIN_PASSWORD} characters`
      : null;
  const confirmError =
    submitted && !passwordError && password !== confirmPassword
      ? "Passwords don't match"
      : null;

  async function handleSubmit() {
    setSubmitted(true);
    setError("");
    if (password.length < MIN_PASSWORD || password !== confirmPassword) {
      haptics.warning();
      return;
    }
    setLoading(true);
    try {
      await api.resetPassword(token ?? "", password);
      haptics.success();
      setDone(true);
    } catch (err) {
      haptics.error();
      setError(
        err instanceof Error
          ? err.message
          : "This reset link is invalid or has expired.",
      );
    } finally {
      setLoading(false);
    }
  }

  const requestNew = (
    <Pressable
      onPress={() => router.replace("/(auth)/forgot-password")}
      accessibilityRole="link"
      hitSlop={8}
    >
      <Text variant="label" tone="primary">
        Request a new reset link
      </Text>
    </Pressable>
  );

  if (!token) {
    return (
      <AuthShell title="Link incomplete" footer={requestNew}>
        <FormNotice icon="link-outline">
          This reset link is missing its token. Please request a new one.
        </FormNotice>
      </AuthShell>
    );
  }

  if (done) {
    return (
      <AuthShell title="Password updated">
        <FormNotice tone="success">
          Your password has been reset. Taking you to sign in…
        </FormNotice>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Pick something memorable that you don't use elsewhere."
      footer={error ? requestNew : undefined}
    >
      {error ? <FormNotice>{error}</FormNotice> : null}
      <PasswordInput
        label="New password"
        placeholder={`At least ${MIN_PASSWORD} characters`}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => confirmRef.current?.focus()}
        value={password}
        onChangeText={setPassword}
        error={passwordError}
      />
      <PasswordInput
        ref={confirmRef}
        label="Confirm new password"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={handleSubmit}
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        error={confirmError}
      />
      <Button
        size="lg"
        fullWidth
        className="mt-2"
        onPress={handleSubmit}
        loading={loading}
      >
        Reset password
      </Button>
    </AuthShell>
  );
}
