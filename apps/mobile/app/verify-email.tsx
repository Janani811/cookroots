import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { AuthFooterLink, AuthShell, authErrorMessage, FormNotice } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { haptics } from "@/lib/haptics";
import { useColors } from "@/lib/theme-context";
import { useToast } from "@/lib/toast-context";

type Status = "verifying" | "done" | "failed";

function continueIntoApp() {
  if (router.canGoBack()) router.back();
  else router.replace("/(tabs)");
}

/**
 * Opened from the verification email (https://…/verify-email?token=…) when the
 * app is installed; the website handles the same link otherwise.
 */
export default function VerifyEmailScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const { user, refreshUser } = useAuth();
  const colors = useColors();
  const toast = useToast();
  const [status, setStatus] = useState<Status>(token ? "verifying" : "failed");
  const [error, setError] = useState(token ? "" : "This link is missing its verification code.");
  const [resending, setResending] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true; // a token can only be used once
    api
      .verifyEmail(token)
      .then(async () => {
        haptics.success();
        setStatus("done");
        // Signed in on this device: pick up emailVerified so the banner disappears.
        if (user) refreshUser(await api.getMe().catch(() => ({ ...user, emailVerified: true })));
      })
      .catch((err) => {
        haptics.error();
        setStatus("failed");
        setError(authErrorMessage(err, err instanceof Error && err.message ? err.message : "This link is invalid or has expired."));
      });
  }, [token, user, refreshUser]);

  async function resend() {
    setResending(true);
    try {
      const res = await api.resendVerification();
      if (res.alreadyVerified) {
        refreshUser(await api.getMe());
        setStatus("done");
        return;
      }
      toast.success(`We sent a new link to ${user?.email ?? "your email"}.`);
    } catch (err) {
      toast.fromError(err, "Couldn't send the email. Try again in a moment.");
    } finally {
      setResending(false);
    }
  }

  if (status === "verifying") {
    return (
      <AuthShell stateKey="verifying" title="Verifying your email…" showBack={false}>
        <View className="flex-row items-center gap-3" accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <Text variant="body" tone="soft">
            This only takes a moment.
          </Text>
        </View>
      </AuthShell>
    );
  }

  if (status === "done") {
    return (
      <AuthShell
        stateKey="done"
        title="You're verified."
        subtitle="Your email is confirmed. You can now share recipes with the CookRoots community."
        showBack={false}
      >
        <Button size="lg" fullWidth iconRight="arrow-forward" onPress={continueIntoApp}>
          Continue to CookRoots
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      stateKey="failed"
      title="This link didn't work."
      subtitle="Verification links can be used once and expire after 24 hours."
      footer={user ? undefined : <AuthFooterLink prompt="Need a new link?" action="Sign in" onPress={() => router.replace("/(auth)/login")} />}
    >
      <FormNotice>{error}</FormNotice>
      {user ? (
        <Button size="lg" fullWidth icon="mail-outline" loading={resending} onPress={resend}>
          Send a new link
        </Button>
      ) : null}
      <Button size="lg" variant="outline" fullWidth onPress={continueIntoApp}>
        Back to CookRoots
      </Button>
    </AuthShell>
  );
}
