import * as Notifications from "expo-notifications";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { IconButton } from "@/components/ui/IconButton";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const POLL_INTERVAL_MS = 30_000;

/** Bell with unread badge; polls while the app is in the foreground. */
export function NotificationBellButton({ variant = "outline" }: { variant?: "outline" | "soft" | "overlay" }) {
  const { user } = useAuth();
  const [count, setCount] = useState(0);

  const refresh = useCallback(() => {
    if (!user) return;
    api
      .getUnreadNotificationCount()
      .then((r) => setCount(r.count))
      .catch(() => {});
  }, [user]);

  // A push that arrives while the app is open means there's something new.
  useEffect(() => {
    if (!user) return;
    const sub = Notifications.addNotificationReceivedListener(() => refresh());
    return () => sub.remove();
  }, [user, refresh]);

  // Poll only while the app is in the foreground; catch up when it returns.
  useEffect(() => {
    if (!user) return;
    let interval: ReturnType<typeof setInterval> | undefined;

    function start() {
      if (interval) return;
      refresh();
      interval = setInterval(refresh, POLL_INTERVAL_MS);
    }
    function stop() {
      clearInterval(interval);
      interval = undefined;
    }

    if (AppState.currentState === "active") start();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") start();
      else stop();
    });
    return () => {
      stop();
      sub.remove();
    };
  }, [user, refresh]);

  // Coming back to this screen (e.g. after reading notifications) updates the badge.
  useFocusEffect(refresh);

  if (!user) return null;

  return (
    <IconButton
      icon="notifications-outline"
      variant={variant}
      badge={count}
      onPress={() => router.push("/notifications")}
      accessibilityLabel="Notifications"
    />
  );
}
