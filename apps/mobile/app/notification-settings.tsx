import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Switch, View } from "react-native";
import { StatusView } from "@/components/StatusView";
import { Button } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { Text } from "@/components/ui/Text";
import { api, type NotificationType } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useColors } from "@/lib/theme-context";
import { useToast } from "@/lib/toast-context";

const TYPES: { type: NotificationType; title: string; subtitle: string; icon: IconName }[] = [
  { type: "comment", title: "Comments", subtitle: "Someone comments on your recipe", icon: "chatbubble-outline" },
  { type: "reply", title: "Replies", subtitle: "Someone replies to your comment", icon: "chatbubbles-outline" },
  { type: "tried", title: "“I made it” posts", subtitle: "Someone cooks your recipe", icon: "camera-outline" },
  { type: "rating", title: "Ratings", subtitle: "Someone rates your recipe", icon: "star-outline" },
  { type: "like", title: "Likes", subtitle: "Someone likes your recipe", icon: "heart-outline" },
];

/**
 * Which kinds of notification reach the phone. Muted kinds still show in the
 * in-app list (the bell); this only controls pushes.
 */
export default function NotificationSettingsScreen() {
  const { user } = useAuth();
  const colors = useColors();
  const toast = useToast();
  const [muted, setMuted] = useState<Set<NotificationType> | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!user) return;
    api
      .getNotificationPreferences()
      .then((p) => setMuted(new Set(p.mutedTypes)))
      .catch(() => setFailed(true));
  }, [user]);

  async function toggle(type: NotificationType, on: boolean) {
    if (!muted) return;
    const previous = muted;
    const next = new Set(muted);
    if (on) next.delete(type);
    else next.add(type);
    setMuted(next); // optimistic
    try {
      await api.setNotificationPreferences([...next]);
    } catch (err) {
      setMuted(previous);
      toast.fromError(err, "Couldn't save that change");
    }
  }

  if (failed) {
    return (
      <View className="flex-1 bg-background">
        <StatusView icon="cloud-offline-outline" title="Couldn't load your settings" description="Check your connection and try again." />
      </View>
    );
  }

  if (!muted) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <ScreenContainer>
      <Text variant="body" tone="soft">
        Choose what reaches your phone. Everything still appears under the bell in the app.
      </Text>

      <View className="mt-5 overflow-hidden rounded-2xl border border-line bg-surface">
        {TYPES.map((t, i) => {
          const on = !muted.has(t.type);
          return (
            <View
              key={t.type}
              className={i < TYPES.length - 1 ? "flex-row items-center gap-3 border-b border-line px-4 py-3.5" : "flex-row items-center gap-3 px-4 py-3.5"}
            >
              <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
                <Icon name={t.icon} size={18} color="primary" />
              </View>
              <View className="flex-1">
                <Text variant="label" className="text-[15px]">
                  {t.title}
                </Text>
                <Text variant="caption" tone="muted">
                  {t.subtitle}
                </Text>
              </View>
              <Switch
                value={on}
                onValueChange={(v) => toggle(t.type, v)}
                accessibilityLabel={`${t.title} notifications`}
                trackColor={{ false: colors.lineStrong, true: colors.primary }}
                thumbColor={colors.surface}
              />
            </View>
          );
        })}
      </View>

      <Text variant="caption" tone="muted" className="mt-6">
        To turn off all notifications, or change sounds, use your phone's settings.
      </Text>
      <Button variant="outline" className="mt-3 self-start" onPress={() => Linking.openSettings()}>
        Phone settings
      </Button>
    </ScreenContainer>
  );
}
