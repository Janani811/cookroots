import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import {
  AuthFooterLink,
  AuthShell,
  authErrorMessage,
  EMAIL_RE,
  FormNotice,
} from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { api } from "@/lib/api";
import { haptics } from "@/lib/haptics";

/** Seconds before "Resend link" is available again (the API also rate-limits). */
const RESEND_COOLDOWN = 30;

/** 60 → "1 hour", 90 → "90 minutes", 1440 → "24 hours". */
function expiryLabel(minutes: number) {
  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    return `${hours} hour${hours === 1 ? "" : "s"}`;
  }
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
}

function backToSignIn() {
  if (router.canGoBack()) router.back();
  else router.replace("/(auth)/login");
}

export default function ForgotPasswordScreen() {
  // Sign-in passes along whatever was typed there.
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? "");
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [expiresIn, setExpiresIn] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resent, setResent] = useState(false);
  const busy = useRef(false);

  const trimmed = email.trim();
  const emailError = submitted
    ? !trimmed
      ? "Enter your email address"
      : !EMAIL_RE.test(trimmed)
        ? "That doesn't look like an email address"
        : null
    : null;

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  /** Same request for the first send and for "Resend link". */
  async function send(address: string, isResend: boolean) {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setError("");
    try {
      const res = await api.forgotPassword(address);
      setExpiresIn(typeof res.expiresInMinutes === "number" ? res.expiresInMinutes : null);
      haptics.success();
      setSentTo(address);
      setResent(isResend);
      setCooldown(RESEND_COOLDOWN);
    } catch (err) {
      haptics.error();
      setError(
        authErrorMessage(
          err,
          "We couldn't send the link just now. Please try again.",
        ),
      );
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  function handleSubmit() {
    setSubmitted(true);
    if (!EMAIL_RE.test(trimmed)) {
      haptics.warning();
      return;
    }
    send(trimmed, false);
  }

  if (sentTo) {
    return (
      <AuthShell
        stateKey="sent"
        title="Check your inbox."
        subtitle={
          <Text
            variant="body"
            tone="soft"
            className="max-w-[340px] text-[15.5px] leading-[23px]"
          >
            If an account exists for{" "}
            <Text
              variant="raw"
              className="font-sans-semibold text-[15.5px] text-ink"
            >
              {sentTo}
            </Text>
            , we'll send you a password reset link. Check your inbox and follow
            the instructions to continue.
          </Text>
        }
        footer={
          <AuthFooterLink
            prompt="Wrong address?"
            action="Use a different email"
            onPress={() => setSentTo(null)}
          />
        }
      >
        <View className="flex-row items-center gap-3.5 rounded-control border border-line bg-surface p-4">
          <View className="h-11 w-11 items-center justify-center rounded-full bg-primary-soft">
            <Icon name="mail-unread-outline" size={20} color="primary" />
          </View>
          <Text variant="bodySm" tone="soft" className="flex-1">
            {expiresIn ? `The link is valid for ${expiryLabel(expiresIn)}. ` : ""}
            Can't find it? Check your spam or promotions folder.
          </Text>
        </View>

        {error ? <FormNotice>{error}</FormNotice> : null}
        {resent && !error ? (
          <FormNotice tone="success" icon="checkmark-circle">
            We've sent another link.
          </FormNotice>
        ) : null}

        <Button size="lg" fullWidth icon="arrow-back" onPress={backToSignIn}>
          Back to sign in
        </Button>
        <Pressable
          onPress={() => send(sentTo, true)}
          disabled={cooldown > 0 || loading}
          accessibilityRole="button"
          accessibilityState={{
            disabled: cooldown > 0 || loading,
            busy: loading,
          }}
          accessibilityLabel={
            cooldown > 0
              ? `Resend link, available in ${cooldown} seconds`
              : "Resend link"
          }
          className="-mt-1 min-h-[44px] items-center justify-center active:opacity-60"
        >
          <Text
            variant="label"
            tone={cooldown > 0 || loading ? "muted" : "primary"}
          >
            {loading
              ? "Sending…"
              : cooldown > 0
                ? `Resend link in ${cooldown}s`
                : "Resend link"}
          </Text>
        </Pressable>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      stateKey="form"
      title="Let's get you back in."
      subtitle="Enter the email address linked to your account. We'll send you a secure link to reset your password."
      footer={
        <AuthFooterLink
          prompt="Remembered your password?"
          action="Sign in"
          onPress={backToSignIn}
        />
      }
    >
      {error ? <FormNotice>{error}</FormNotice> : null}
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
        returnKeyType="send"
        onSubmitEditing={handleSubmit}
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          if (error) setError("");
        }}
        error={emailError}
      />
      <Button
        size="lg"
        fullWidth
        icon="paper-plane-outline"
        className="mt-1"
        onPress={handleSubmit}
        loading={loading}
      >
        {loading ? "Sending…" : "Send reset link"}
      </Button>
    </AuthShell>
  );
}
