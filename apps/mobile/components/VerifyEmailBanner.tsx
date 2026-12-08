import { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { Icon } from "@/components/ui/Icon";
import { Text } from "@/components/ui/Text";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";
import { useToast } from "@/lib/toast-context";

function LinkAction({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      className="rounded-full bg-surface px-3.5 py-1.5 active:opacity-70"
    >
      <Text variant="label" tone="ink" className="text-[13px]">
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Reminder for signed-in users who haven't verified their email yet. They can
 * browse, like and save, but not post until they click the emailed link
 * (which opens the app's /verify-email screen when installed, the website otherwise).
 */
export function VerifyEmailBanner({ className }: { className?: string }) {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [devLink, setDevLink] = useState<string | null>(null);

  // Only on an explicit false (older cached user objects don't have the field).
  if (!user || user.emailVerified !== false) return null;
  const email = user.email;

  async function resend() {
    setSending(true);
    try {
      const res = await api.resendVerification();
      if (res.alreadyVerified) {
        // Verified on another device: refresh so the banner disappears.
        refreshUser(await api.getMe());
        return;
      }
      setSentTo(email);
      if (res.devVerifyUrl) setDevLink(res.devVerifyUrl);
      toast.success("Verification email sent");
    } catch (err) {
      toast.fromError(err, "Couldn't send the email. Try again in a moment.");
    } finally {
      setSending(false);
    }
  }

  async function checkAgain() {
    try {
      const me = await api.getMe();
      refreshUser(me);
      if (me.emailVerified === false) toast.show("Not verified yet. Open the link in the email first.");
    } catch {
      toast.error("Couldn't check right now. Try again in a moment.");
    }
  }

  return (
    <View className={cn("rounded-card bg-accent-soft p-4", className)} accessibilityLiveRegion="polite">
      <View className="flex-row items-start gap-3">
        <View className="h-9 w-9 items-center justify-center rounded-full bg-accent">
          <Icon name="mail-unread-outline" size={18} color="onAccent" />
        </View>
        <View className="flex-1">
          <Text variant="label" tone="ink">
            {sentTo ? "Check your inbox" : "Verify your email"}
          </Text>
          <Text variant="bodySm" tone="soft" className="mt-0.5">
            {sentTo
              ? `We sent a new link to ${sentTo}. Open it, then tap "I've verified".`
              : `Confirm ${email} to post recipes, comments and photos.`}
          </Text>
        </View>
      </View>
      <View className="mt-3 flex-row flex-wrap gap-2 pl-12">
        {devLink ? (
          <LinkAction label="Open link" onPress={() => Linking.openURL(devLink)} />
        ) : (
          <LinkAction label={sending ? "Sending…" : "Resend email"} onPress={resend} disabled={sending} />
        )}
        <LinkAction label="I've verified" onPress={checkAgain} />
      </View>
    </View>
  );
}
