import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, View } from "react-native";
import { StatusView } from "@/components/StatusView";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { api, type BlockedUser } from "@/lib/api";
import { useModeration } from "@/lib/moderation-context";
import { useColors } from "@/lib/theme-context";

/** People you blocked, with Unblock (Profile → Blocked people). */
export default function BlockedUsersScreen() {
  const colors = useColors();
  const moderation = useModeration();
  const [people, setPeople] = useState<BlockedUser[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    api
      .getBlockedUsers()
      .then(setPeople)
      .catch(() => setFailed(true));
  }, []);

  useEffect(load, [load]);

  async function unblock(person: BlockedUser) {
    await moderation.unblock(person.id);
    setPeople((prev) => prev?.filter((p) => p.id !== person.id) ?? null);
  }

  if (failed) {
    return (
      <View className="flex-1 bg-background">
        <StatusView
          icon="cloud-offline-outline"
          title="Couldn't load blocked people"
          description="Check your connection and try again."
          actions={[{ label: "Try again", onPress: load, icon: "refresh" }]}
        />
      </View>
    );
  }

  if (!people) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <FlatList
      className="flex-1 bg-background"
      data={people}
      keyExtractor={(p) => p.id}
      contentContainerStyle={{ padding: 20, paddingBottom: 40, flexGrow: 1 }}
      ListHeaderComponent={
        people.length ? (
          <Text variant="bodySm" tone="muted" className="mb-4">
            You don't see their recipes, comments or posts, and they can't comment on your recipes.
          </Text>
        ) : null
      }
      ListEmptyComponent={
        <StatusView
          compact
          icon="ban-outline"
          title="No one is blocked"
          description="To block someone, open their profile or a comment's menu."
        />
      }
      ItemSeparatorComponent={() => <View className="h-px bg-line" />}
      renderItem={({ item }) => (
        <View className="flex-row items-center gap-3 py-3">
          <Pressable
            className="flex-1 flex-row items-center gap-3"
            onPress={() => router.push(`/users/${item.id}`)}
            accessibilityRole="button"
            accessibilityLabel={`${item.name}'s profile`}
          >
            <Avatar uri={item.profileImage} name={item.name} size="sm" />
            <Text variant="label" numberOfLines={1} className="flex-1">
              {item.name}
            </Text>
          </Pressable>
          <Button size="sm" variant="outline" onPress={() => unblock(item)}>
            Unblock
          </Button>
        </View>
      )}
    />
  );
}
