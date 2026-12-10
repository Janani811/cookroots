import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { api } from "@/lib/api";

/**
 * Push notifications (Expo push service → Firebase Cloud Messaging).
 * The API sends a push whenever it creates an in-app notification (like,
 * comment, reply, rating, "I made it"); this module gets the device ready
 * for that and registers its token.
 */

const TOKEN_KEY = "cookroots_push_token";
export const CHANNEL_ID = "default";

export type PushPermission = "granted" | "denied" | "undetermined";

// While the app is open, still show the banner (the in-app bell updates too).
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/** Android needs a channel before the first notification; the user can tune it in system settings. */
async function ensureChannel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Activity on your recipes",
    description: "Likes, comments, replies, ratings and people who made your recipes",
    importance: Notifications.AndroidImportance.HIGH,
    lightColor: "#174D32",
  });
}

export async function getPushPermission(): Promise<PushPermission> {
  const { status } = await Notifications.getPermissionsAsync();
  return status === "granted" ? "granted" : status === "denied" ? "denied" : "undetermined";
}

/** Whether the system will still show the permission dialog (false once the user said "Don't allow"). */
export async function canAskForPush(): Promise<boolean> {
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  return status !== "granted" && canAskAgain;
}

/**
 * Makes sure this device receives pushes for the signed-in user. With `ask`,
 * shows the system permission dialog if it hasn't been answered yet. Safe to
 * call on every launch: an unchanged token is simply re-registered.
 */
export async function enablePush({ ask }: { ask: boolean }): Promise<PushPermission> {
  try {
    await ensureChannel();
    let permission = await getPushPermission();
    if (permission !== "granted" && ask && (await canAskForPush())) {
      const res = await Notifications.requestPermissionsAsync();
      permission = res.status === "granted" ? "granted" : "denied";
    }
    if (permission !== "granted") return permission;

    const projectId =
      (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ??
      Constants.easConfig?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    await api.registerPushToken(token);
    await AsyncStorage.setItem(TOKEN_KEY, token);
    return "granted";
  } catch (err) {
    // No Firebase config in this build, emulator without Play services, offline…
    if (__DEV__) console.warn("Push registration skipped:", err instanceof Error ? err.message : err);
    return getPushPermission().catch(() => "undetermined" as const);
  }
}

/** Call before signing out (while the session is still valid). Never throws. */
export async function disablePushForThisDevice(): Promise<void> {
  try {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (token) await api.unregisterPushToken(token);
  } catch {
    // The API also drops tokens Expo reports as dead; nothing else to do.
  } finally {
    await AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
  }
}

/** Forget the stored token without calling the API (the account no longer exists). */
export async function forgetPushToken(): Promise<void> {
  await AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
}

/** Where a tapped notification should take the user. */
export function routeForNotification(data: unknown): string {
  const recipeId =
    data && typeof data === "object" && "recipeId" in data && typeof data.recipeId === "string" ? data.recipeId : null;
  if (!recipeId) return "/notifications";
  // Comment and reply notifications open the recipe at its comments.
  const focus = data && typeof data === "object" && "focus" in data && data.focus === "comments";
  return focus ? `/recipes/${recipeId}?focus=comments` : `/recipes/${recipeId}`;
}
