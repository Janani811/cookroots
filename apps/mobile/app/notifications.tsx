import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, SectionList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthGate } from "@/components/AuthGate";
import { RowsSkeleton } from "@/components/Skeletons";
import { StatusView } from "@/components/StatusView";
import { Avatar } from "@/components/ui/Avatar";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { Text } from "@/components/ui/Text";
import { api, type AppNotification, type NotificationType } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/format";
import { haptics } from "@/lib/haptics";

const TYPE_META: Record<NotificationType, { icon: IconName; bg: string; fg: "#FFFFFF" | "onAccent" }> = {
  like: { icon: "heart", bg: "bg-error", fg: "#FFFFFF" },
  comment: { icon: "chatbubble", bg: "bg-botanical", fg: "#FFFFFF" },
  reply: { icon: "arrow-undo", bg: "bg-botanical", fg: "#FFFFFF" },
  rating: { icon: "star", bg: "bg-accent", fg: "onAccent" },
  tried: { icon: "camera", bg: "bg-secondary", fg: "#FFFFFF" },
};

function action(n: AppNotification): string {
  switch (n.type) {
    case "like":
      return "liked";
    case "comment":
      return "commented on";
    case "reply":
      return "replied to your comment on";
    case "rating":
      return n.data ? `rated ${n.data}★` : "rated";
    case "tried":
      return "made";
    default:
      return "interacted with";
  }
}

function quote(n: AppNotification): string | null {
  return (n.type === "comment" || n.type === "reply") && n.data ? n.data : null;
}

function groupLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const t = d.getTime();
  if (t >= startOfToday) return "Today";
  if (t >= startOfToday - 86_400_000) return "Yesterday";
  if (t >= startOfToday - 6 * 86_400_000) return "This week";
  return "Earlier";
}

function NotificationRow({ n, onPress }: { n: AppNotification; onPress: () => void }) {
  const meta = TYPE_META[n.type] ?? TYPE_META.comment;
  const name = n.actor.name || "Someone";
  const recipe = n.recipeTitle ?? "your recipe";
  const q = quote(n);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${n.isRead ? "" : "Unread. "}${name} ${action(n)} ${recipe}. ${formatRelative(n.createdAt)}`}
      className={cn("flex-row gap-3.5 rounded-card px-3.5 py-3.5 active:opacity-80", !n.isRead && "bg-primary-soft")}
    >
      <Pressable
        onPress={() => router.push(`/users/${n.actor.id}`)}
        accessibilityRole="button"
        accessibilityLabel={`View ${name}'s profile`}
        hitSlop={4}
      >
        <Avatar uri={n.actor.profileImage} name={name} size="md" />
        <View
          className={cn(
            "absolute -bottom-1 -right-1 h-[22px] w-[22px] items-center justify-center rounded-full border-2 border-background",
            meta.bg
          )}
        >
          <Icon name={meta.icon} size={11} color={meta.fg} />
        </View>
      </Pressable>
      <View className="flex-1">
        <Text variant="body" numberOfLines={3}>
          <Text variant="raw" className="font-sans-bold text-[15px] text-ink">
            {name}
          </Text>{" "}
          {action(n)}{" "}
          <Text variant="raw" className="font-sans-semibold text-[15px] text-ink">
            {recipe}
          </Text>
        </Text>
        {q ? (
          <Text variant="bodySm" tone="soft" numberOfLines={2} className="mt-1 border-l-2 border-line-strong pl-2.5">
            {q}
          </Text>
        ) : null}
        <Text variant="caption" tone="muted" className="mt-1">
          {formatRelative(n.createdAt)}
        </Text>
      </View>
      {!n.isRead ? <View className="mt-2 h-2.5 w-2.5 rounded-full bg-secondary" accessibilityElementsHidden /> : null}
    </Pressable>
  );
}

/** Activity on the cook's recipes, grouped by day, unread highlighted. */
export default function NotificationsScreen() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const data = await api.getNotifications();
      setNotifications(data);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const sections = useMemo(() => {
    const order = ["Today", "Yesterday", "This week", "Earlier"];
    const map = new Map<string, AppNotification[]>();
    for (const n of notifications) {
      const label = groupLabel(n.createdAt);
      map.set(label, [...(map.get(label) ?? []), n]);
    }
    return order.filter((k) => map.has(k)).map((title) => ({ title, data: map.get(title)! }));
  }, [notifications]);

  const unread = notifications.filter((n) => !n.isRead).length;

  function handlePress(n: AppNotification) {
    if (!n.isRead) {
      setNotifications((prev) => prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item)));
      api.markNotificationRead(n.id).catch(() => {});
    }
    if (n.recipeId) {
      const atComments = n.type === "comment" || n.type === "reply";
      router.push(atComments ? `/recipes/${n.recipeId}?focus=comments` : `/recipes/${n.recipeId}`);
    }
  }

  function handleMarkAllRead() {
    haptics.success();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    api.markAllNotificationsRead().catch(() => {});
  }

  if (!user) {
    return (
      <AuthGate
        icon="notifications-outline"
        title="Stay in the loop"
        description="See when cooks like, rate, comment on or make your recipes."
      />
    );
  }

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <RowsSkeleton rows={6} />
      </ScreenContainer>
    );
  }

  if (error && notifications.length === 0) {
    return (
      <StatusView
        icon="cloud-offline-outline"
        title="Couldn't load notifications"
        description="Check your connection and try again."
        actions={[{ label: "Try again", onPress: () => { setLoading(true); load(); } }]}
      />
    );
  }

  return (
    <SectionList
      className="flex-1 bg-background"
      sections={sections}
      keyExtractor={(n) => n.id}
      stickySectionHeadersEnabled={false}
      contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 12, paddingBottom: insets.bottom + 24, flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
      ListHeaderComponent={
        <View className="mb-2 flex-row items-end justify-between px-2">
          <View>
            <Text variant="title">Notifications</Text>
            <Text variant="bodySm" tone="muted" className="mt-0.5">
              {unread > 0 ? `${unread} new` : "You're all caught up"}
            </Text>
          </View>
          {unread > 0 ? (
            <Pressable
              onPress={handleMarkAllRead}
              hitSlop={8}
              accessibilityRole="button"
              className="flex-row items-center gap-1 rounded-full bg-sunken px-3 py-1.5"
            >
              <Icon name="checkmark-done" size={15} color="primary" />
              <Text variant="label" tone="primary" className="text-[13px]">
                Mark all read
              </Text>
            </Pressable>
          ) : null}
        </View>
      }
      renderSectionHeader={({ section }) => (
        <Text variant="overline" tone="muted" className="mb-1 mt-5 px-2">
          {section.title}
        </Text>
      )}
      renderItem={({ item }) => <NotificationRow n={item} onPress={() => handlePress(item)} />}
      ItemSeparatorComponent={() => <View className="h-1" />}
      ListEmptyComponent={
        <StatusView
          compact
          icon="notifications-outline"
          title="No notifications yet"
          description="When someone likes, rates or makes one of your recipes, you'll see it here."
          actions={[{ label: "Share a recipe", icon: "add", onPress: () => router.push("/(tabs)/create") }]}
          className="flex-1"
        />
      }
    />
  );
}
