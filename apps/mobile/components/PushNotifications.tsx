import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { InteractionManager } from "react-native";
import { useAuth } from "@/lib/auth-context";
import { enablePush, routeForNotification } from "@/lib/push";

/**
 * Renders nothing. Registers the device for pushes once someone is signed in
 * (asking for permission the first time), and opens the right screen when a
 * notification is tapped — including one that launched the app.
 */
export function PushNotifications() {
  const { user } = useAuth();
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    // Wait until the post-sign-in navigation has finished: the system permission
    // dialog interrupting a screen transition can leave the screen blank on Android.
    let cancelled = false;
    const task = InteractionManager.runAfterInteractions(() => {
      setTimeout(() => {
        if (!cancelled) enablePush({ ask: true });
      }, 1200);
    });
    return () => {
      cancelled = true;
      task.cancel();
    };
  }, [user?.id]);

  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = response.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    // Let the navigator mount first when the tap launched the app.
    const t = setTimeout(() => router.push(routeForNotification(response.notification.request.content.data) as never), 50);
    return () => clearTimeout(t);
  }, [response]);

  return null;
}
