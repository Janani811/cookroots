import { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, TextInput, View } from "react-native";
import { AuthShell, authErrorMessage, FormNotice } from "@/components/auth/AuthShell";
import { CODE_LENGTH, CodeInput } from "@/components/auth/CodeInput";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { haptics } from "@/lib/haptics";

/** Matches the API's minimum gap between codes for one email. */
const RESEND_SECONDS = 30;

/**
 * Step 2 of passwordless sign-in / sign-up: enter the 6-digit code emailed to
 * `email`. Submits by itself on the sixth digit. `name` is passed back when
 * resending a sign-up code. `devCode` is only ever set by a local API without
 * email configured.
 */
export function CodeStep({
  email,
  name,
  devCode: initialDevCode,
  title,
  onBack,
  onSignedIn,
}: {
  email: string;
  name?: string;
  devCode?: string;
  title: string;
  onBack: () => void;
  onSignedIn: () => void;
}) {
  const { signInWithCode } = useAuth();
  const inputRef = useRef<TextInput>(null);
  const busy = useRef(false);
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const [devCode, setDevCode] = useState(initialDevCode);

  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 350);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function verify(full: string) {
    if (busy.current) return;
    busy.current = true;
    setVerifying(true);
    setError("");
    try {
      await signInWithCode(email, full);
    } catch (err) {
      haptics.error();
      setError(authErrorMessage(err, err instanceof Error && err.message ? err.message : "That code didn't work."));
      setCode("");
      busy.current = false;
      setVerifying(false);
      inputRef.current?.focus();
      return;
    }
    // Signed in: this screen is about to close. Release the keyboard and don't
    // touch state again (busy stays set, so the code can't be resubmitted).
    haptics.success();
    inputRef.current?.blur();
    Keyboard.dismiss();
    onSignedIn();
  }

  function onChange(next: string) {
    setCode(next);
    if (error) setError("");
    if (next.length === CODE_LENGTH) verify(next);
  }

  async function resend() {
    setResending(true);
    setError("");
    try {
      const res = await api.requestLoginCode(email, name);
      setDevCode(res.devCode);
      setResent(true);
      setCode("");
      setCooldown(RESEND_SECONDS);
      inputRef.current?.focus();
    } catch (err) {
      setError(authErrorMessage(err, err instanceof Error && err.message ? err.message : "Couldn't send a new code."));
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthShell
      stateKey="code"
      title={title}
      onBack={onBack}
      subtitle={
        <Text variant="body" tone="soft" className="max-w-[340px] text-[15.5px] leading-[23px]">
          We sent a 6-digit code to{" "}
          <Text variant="raw" className="font-sans-semibold text-[15.5px] text-ink">
            {email}
          </Text>
          . Enter it below to continue.
        </Text>
      }
      footer={
        <Pressable onPress={onBack} accessibilityRole="button" className="min-h-[44px] justify-center px-2 active:opacity-60">
          <Text variant="label" tone="primary">
            Use a different email
          </Text>
        </Pressable>
      }
    >
      {error ? <FormNotice>{error}</FormNotice> : null}
      {resent && !error ? (
        <FormNotice tone="success" icon="mail-unread-outline">
          We sent a new code. Only the newest code works.
        </FormNotice>
      ) : null}

      <CodeInput ref={inputRef} value={code} onChange={onChange} invalid={!!error} editable={!verifying} />

      {devCode ? (
        <Text variant="caption" tone="muted" accessibilityLabel={`Development code ${devCode.split("").join(" ")}`}>
          {`Development only: email isn't set up on this server, so the code is ${devCode}.`}
        </Text>
      ) : null}

      <Button
        size="lg"
        fullWidth
        className="mt-1"
        loading={verifying}
        disabled={code.length < CODE_LENGTH}
        onPress={() => verify(code)}
      >
        {verifying ? "Checking…" : "Continue"}
      </Button>

      <View className="items-center">
        <Pressable
          onPress={resend}
          disabled={cooldown > 0 || resending}
          accessibilityRole="button"
          accessibilityState={{ disabled: cooldown > 0 || resending, busy: resending }}
          className="min-h-[44px] justify-center px-2 active:opacity-60"
        >
          <Text variant="label" tone={cooldown > 0 || resending ? "muted" : "primary"}>
            {resending ? "Sending…" : cooldown > 0 ? `Didn't get it? Resend in ${cooldown}s` : "Didn't get it? Resend code"}
          </Text>
        </Pressable>
      </View>
    </AuthShell>
  );
}
