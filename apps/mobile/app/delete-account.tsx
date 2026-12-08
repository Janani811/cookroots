import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { FormNotice } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { Text } from "@/components/ui/Text";
import { useAuth } from "@/lib/auth-context";
import { haptics } from "@/lib/haptics";
import { openPrivacyPolicy } from "@/lib/links";
import { useToast } from "@/lib/toast-context";

const WHAT_IS_DELETED = [
  "Your profile: name, email, photo and details",
  "Every recipe you created, with its photos",
  "Your comments, replies, ratings, likes and “I made it” posts",
  "Saved recipes, collections, grocery lists and notifications",
];

/** Permanently deletes the account (Google Play requires this in the app). */
export default function DeleteAccountScreen() {
  const { user, deleteAccount } = useAuth();
  const toast = useToast();
  const [confirm, setConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const confirmed = confirm.trim().toUpperCase() === "DELETE";

  async function handleDelete() {
    if (!confirmed || deleting) return;
    setDeleting(true);
    setError("");
    try {
      await deleteAccount();
      haptics.success();
      toast.show("Your account has been deleted.");
      router.dismissAll();
      router.replace("/(tabs)");
    } catch (err) {
      haptics.error();
      setError(err instanceof Error && err.message ? err.message : "We couldn't delete your account. Please try again.");
      setDeleting(false);
    }
  }

  if (!user) {
    return (
      <ScreenContainer>
        <Text variant="body" tone="soft">
          Sign in to the account you want to delete.
        </Text>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View className="h-12 w-12 items-center justify-center rounded-full bg-error-soft">
        <Icon name="trash-outline" size={22} color="error" />
      </View>
      <Text variant="title" className="mt-4">
        Delete your account?
      </Text>
      <Text variant="body" tone="soft" className="mt-2">
        This is permanent and happens right away. We can’t undo it or recover anything afterwards. It removes:
      </Text>

      <View className="mt-4 gap-2.5">
        {WHAT_IS_DELETED.map((item) => (
          <View key={item} className="flex-row items-start gap-2.5">
            <Icon name="close" size={16} color="error" />
            <Text variant="bodySm" tone="soft" className="flex-1">
              {item}
            </Text>
          </View>
        ))}
      </View>

      <View className="mt-6 rounded-control border border-line bg-surface p-4">
        <Text variant="caption" tone="muted">
          Signed in as
        </Text>
        <Text variant="label" className="mt-0.5">
          {user.email}
        </Text>
      </View>

      <View className="mt-6 gap-4">
        {error ? <FormNotice>{error}</FormNotice> : null}
        <Input
          label="Type DELETE to confirm"
          placeholder="DELETE"
          value={confirm}
          onChangeText={(v) => {
            setConfirm(v);
            if (error) setError("");
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={handleDelete}
        />
        <Button
          variant="danger"
          size="lg"
          fullWidth
          icon="trash-outline"
          disabled={!confirmed}
          loading={deleting}
          onPress={handleDelete}
        >
          {deleting ? "Deleting…" : "Permanently delete my account"}
        </Button>
        <Button variant="ghost" fullWidth onPress={() => router.back()} disabled={deleting}>
          Keep my account
        </Button>
      </View>

      <Pressable onPress={openPrivacyPolicy} accessibilityRole="link" className="mt-6 min-h-[44px] items-center justify-center active:opacity-60">
        <Text variant="caption" tone="primary">
          How we handle your data (privacy policy)
        </Text>
      </Pressable>
    </ScreenContainer>
  );
}
