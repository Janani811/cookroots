import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState, Linking, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Text } from "@/components/ui/Text";
import { canAskForPush, enablePush, getPushPermission, type PushPermission } from "@/lib/push";

/**
 * "Push notifications" preference: shows whether pushes are on for this
 * device. Off and still askable → "Turn on" shows the system dialog. Once the
 * user has declined (or to turn them off), Android only allows it from system
 * settings, so the action opens those.
 */
export function PushPreference() {
  const [permission, setPermission] = useState<PushPermission | null>(null);
  const [askable, setAskable] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    Promise.all([getPushPermission(), canAskForPush()])
      .then(([p, a]) => {
        setPermission(p);
        setAskable(a);
      })
      .catch(() => {});
  }, []);

  useFocusEffect(refresh);
  // Coming back from system settings.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => s === "active" && refresh());
    return () => sub.remove();
  }, [refresh]);

  async function turnOn() {
    setBusy(true);
    setPermission(await enablePush({ ask: true }));
    setBusy(false);
    refresh();
  }

  const on = permission === "granted";

  return (
    <View className="flex-row items-center gap-3">
      <View className="h-9 w-9 items-center justify-center rounded-xl bg-accent-soft">
        <Icon name="notifications-outline" size={18} color="onAccent" />
      </View>
      <View className="flex-1">
        <Text variant="label" className="text-[15px]">
          Push notifications
        </Text>
        <Text variant="caption" tone="muted">
          {permission === null ? " " : on ? "On · choose which kinds you get" : "Off on this phone"}
        </Text>
      </View>
      {permission === null ? null : on ? (
        <Button size="sm" variant="ghost" onPress={() => router.push("/notification-settings")} accessibilityLabel="Choose which notifications you get">
          Choose
        </Button>
      ) : askable ? (
        <Button size="sm" onPress={turnOn} loading={busy}>
          Turn on
        </Button>
      ) : (
        <Button size="sm" variant="secondary" onPress={() => Linking.openSettings()}>
          Open settings
        </Button>
      )}
    </View>
  );
}
