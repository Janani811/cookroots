import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Pressable, RefreshControl, View } from "react-native";
import { AuthGate } from "@/components/AuthGate";
import { RowsSkeleton } from "@/components/Skeletons";
import { StatusView } from "@/components/StatusView";
import { IconButton } from "@/components/ui/IconButton";
import { Icon } from "@/components/ui/Icon";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { Text } from "@/components/ui/Text";
import { api, type GroceryList } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatRelative } from "@/lib/format";
import { haptics } from "@/lib/haptics";
import { useToast } from "@/lib/toast-context";

function ListCard({ list, onDelete, deleting }: { list: GroceryList; onDelete: () => void; deleting: boolean }) {
  const items = list.items ?? [];
  const done = items.filter((i) => i.isChecked).length;
  const hasCounts = list.items !== undefined;
  const complete = hasCounts && items.length > 0 && done === items.length;

  return (
    <Pressable
      onPress={() => router.push(`/grocery/${list.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${list.name}${hasCounts ? `, ${done} of ${items.length} items checked` : ""}`}
      className="rounded-card bg-surface p-4 active:opacity-80"
    >
      <View className="flex-row items-center gap-3.5">
        <View className={`h-11 w-11 items-center justify-center rounded-2xl ${complete ? "bg-success-soft" : "bg-accent-soft"}`}>
          <Icon name={complete ? "checkmark-done" : "basket-outline"} size={20} color={complete ? "success" : "onAccent"} />
        </View>
        <View className="flex-1">
          <Text variant="heading" numberOfLines={1}>
            {list.name}
          </Text>
          <Text variant="caption" tone="muted" className="mt-0.5">
            {hasCounts ? `${done}/${items.length} items · ` : ""}
            {formatRelative(list.createdAt)}
          </Text>
        </View>
        <IconButton
          icon="trash-outline"
          size="sm"
          color="muted"
          loading={deleting}
          onPress={onDelete}
          accessibilityLabel={`Delete ${list.name}`}
        />
      </View>
      {hasCounts && items.length > 0 ? (
        <ProgressBar value={done / items.length} className="mt-3.5" accessibilityLabel="Shopping progress" />
      ) : null}
    </Pressable>
  );
}

/** All of the cook's grocery lists, newest first. Lists are created from a recipe's "Shop" action. */
export default function GroceryListsScreen() {
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();
  const [lists, setLists] = useState<GroceryList[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const data = await api.getGroceryListsForUser(user.id);
      setLists([...data].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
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

  function confirmDelete(list: GroceryList) {
    haptics.warning();
    Alert.alert("Delete list?", `"${list.name}" and all its items will be removed.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setDeletingId(list.id);
          try {
            await api.deleteGroceryList(list.id);
            setLists((prev) => prev.filter((l) => l.id !== list.id));
            toast.success("List deleted");
          } catch (err) {
            toast.fromError(err, "Couldn't delete list");
          } finally {
            setDeletingId(null);
          }
        },
      },
    ]);
  }

  if (!authLoading && !user) {
    return (
      <AuthGate
        icon="basket-outline"
        title="Shop smarter"
        description="Turn any recipe into a grocery list and tick items off as you shop."
      />
    );
  }

  if (authLoading || loading) {
    return (
      <ScreenContainer scroll={false}>
        <RowsSkeleton rows={5} />
      </ScreenContainer>
    );
  }

  if (error && lists.length === 0) {
    return (
      <StatusView
        icon="cloud-offline-outline"
        title="Couldn't load your lists"
        description="Check your connection and try again."
        actions={[{ label: "Try again", onPress: () => { setLoading(true); load(); } }]}
      />
    );
  }

  return (
    <ScreenContainer
      contentContainerStyle={{ flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
    >
      <Text variant="overline" tone="secondary">
        Grocery
      </Text>
      <Text variant="title" className="mt-1">
        Your shopping lists
      </Text>

      {lists.length === 0 ? (
        <StatusView
          compact
          icon="basket-outline"
          tone="accent"
          title="No lists yet"
          description='Open a recipe and tap "Shop" to turn its ingredients into a checklist.'
          actions={[{ label: "Find a recipe", icon: "search", onPress: () => router.push("/(tabs)/browse") }]}
          className="flex-1"
        />
      ) : (
        <View className="mt-6 gap-3">
          {lists.map((list) => (
            <ListCard
              key={list.id}
              list={list}
              deleting={deletingId === list.id}
              onDelete={() => confirmDelete(list)}
            />
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}
