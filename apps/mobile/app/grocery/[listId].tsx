import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { LinearTransition, FadeIn, FadeOut } from "react-native-reanimated";
import { RowsSkeleton } from "@/components/Skeletons";
import { StatusView } from "@/components/StatusView";
import { AnimatedView } from "@/components/ui/animated";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { Input } from "@/components/ui/Input";
import { Sheet } from "@/components/ui/Modal";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { Text } from "@/components/ui/Text";
import { api, type GroceryItem, type GroceryList } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/format";
import { haptics } from "@/lib/haptics";
import { useColors } from "@/lib/theme-context";
import { useToast } from "@/lib/toast-context";

function ItemRow({
  item,
  onToggle,
  onRemove,
  last,
}: {
  item: GroceryItem;
  onToggle: () => void;
  onRemove: () => void;
  last: boolean;
}) {
  return (
    <AnimatedView entering={FadeIn} exiting={FadeOut} layout={LinearTransition} className="flex-row items-center pl-4">
      <Pressable
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.isChecked }}
        accessibilityLabel={`${item.quantity ? `${item.quantity} ` : ""}${item.name}`}
        className={cn("flex-1 flex-row items-center gap-3.5 py-3.5", !last && "border-b border-line")}
      >
        <View
          className={cn(
            "h-6 w-6 items-center justify-center rounded-full border-2",
            item.isChecked ? "border-primary bg-primary" : "border-line-strong"
          )}
        >
          {item.isChecked ? <Icon name="checkmark" size={14} color="onPrimary" /> : null}
        </View>
        <View className="flex-1">
          <Text variant="body" tone={item.isChecked ? "muted" : "ink"} className={item.isChecked ? "line-through" : ""}>
            {item.name}
          </Text>
          {item.quantity ? (
            <Text variant="caption" tone="muted" className="mt-0.5">
              {item.quantity}
            </Text>
          ) : null}
        </View>
      </Pressable>
      <IconButton icon="close" size="sm" color="muted" onPress={onRemove} accessibilityLabel={`Remove ${item.name}`} className="mx-2" />
    </AnimatedView>
  );
}

/** One grocery list: progress, unchecked items first, ticked items collected in "In the basket". */
export default function GroceryListDetailScreen() {
  const { listId } = useLocalSearchParams<{ listId: string }>();
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();
  const colors = useColors();
  const [list, setList] = useState<GroceryList | null>(null);
  const [loading, setLoading] = useState(true);
  const [renameOpen, setRenameOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [newItemName, setNewItemName] = useState("");
  const [newItemQuantity, setNewItemQuantity] = useState("");
  const [addingItem, setAddingItem] = useState(false);

  useEffect(() => {
    if (authLoading || !listId) return;
    if (!user) {
      router.replace("/(auth)/login");
      return;
    }
    api
      .getGroceryList(listId)
      .then((data) => {
        setList(data);
        setNameDraft(data.name);
      })
      .catch(() => setList(null))
      .finally(() => setLoading(false));
  }, [listId, user, authLoading]);

  const items = list?.items ?? [];
  const toBuy = useMemo(() => items.filter((i) => !i.isChecked), [items]);
  const inBasket = useMemo(() => items.filter((i) => i.isChecked), [items]);

  function setChecked(itemId: string, checked: boolean) {
    setList((prev) =>
      prev ? { ...prev, items: prev.items?.map((i) => (i.id === itemId ? { ...i, isChecked: checked } : i)) } : prev
    );
  }

  async function handleToggle(item: GroceryItem) {
    const checked = !item.isChecked;
    haptics.select();
    setChecked(item.id, checked);
    if (checked && toBuy.length === 1 && toBuy[0].id === item.id) haptics.success();
    try {
      await api.toggleGroceryItem(item.id, checked);
    } catch (err) {
      setChecked(item.id, !checked);
      toast.fromError(err, "Couldn't update item");
    }
  }

  async function handleRename() {
    const next = nameDraft.trim();
    if (!list || !next || next === list.name) {
      setRenameOpen(false);
      return;
    }
    setRenaming(true);
    try {
      const updated = await api.renameGroceryList(listId, next);
      setList((prev) => (prev ? { ...prev, name: updated.name } : prev));
      setRenameOpen(false);
    } catch (err) {
      toast.fromError(err, "Couldn't rename list");
    } finally {
      setRenaming(false);
    }
  }

  function confirmDelete() {
    if (!list) return;
    haptics.warning();
    Alert.alert("Delete this list?", `"${list.name}" and all its items will be removed.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setDeleting(true);
          try {
            await api.deleteGroceryList(listId);
            toast.success("List deleted");
            if (router.canGoBack()) router.back();
            else router.replace("/grocery");
          } catch (err) {
            toast.fromError(err, "Couldn't delete list");
            setDeleting(false);
          }
        },
      },
    ]);
  }

  async function handleAddItem() {
    const name = newItemName.trim();
    if (!name) return;
    setAddingItem(true);
    try {
      const item = await api.addGroceryItem(listId, name, newItemQuantity.trim() || undefined);
      setList((prev) => (prev ? { ...prev, items: [...(prev.items ?? []), item] } : prev));
      setNewItemName("");
      setNewItemQuantity("");
      haptics.tap();
    } catch (err) {
      toast.fromError(err, "Couldn't add item");
    } finally {
      setAddingItem(false);
    }
  }

  async function handleRemoveItem(itemId: string) {
    const prev = list;
    setList((l) => (l ? { ...l, items: l.items?.filter((i) => i.id !== itemId) } : l));
    try {
      await api.removeGroceryItem(itemId);
    } catch (err) {
      setList(prev);
      toast.fromError(err, "Couldn't remove item");
    }
  }

  async function clearBasket() {
    const ids = inBasket.map((i) => i.id);
    const prev = list;
    setList((l) => (l ? { ...l, items: l.items?.filter((i) => !i.isChecked) } : l));
    const results = await Promise.allSettled(ids.map((id) => api.removeGroceryItem(id)));
    if (results.some((r) => r.status === "rejected")) {
      // Reload to show what actually got removed.
      api.getGroceryList(listId).then(setList).catch(() => setList(prev));
      toast.error("Some items couldn't be removed");
    }
  }

  const header = (
    <Stack.Screen
      options={{
        title: "",
        headerRight: list
          ? () => (
              <View className="flex-row items-center gap-1">
                <IconButton
                  icon="pencil-outline"
                  size="sm"
                  onPress={() => {
                    setNameDraft(list.name);
                    setRenameOpen(true);
                  }}
                  accessibilityLabel="Rename list"
                />
                <IconButton
                  icon="trash-outline"
                  size="sm"
                  color="error"
                  loading={deleting}
                  onPress={confirmDelete}
                  accessibilityLabel="Delete list"
                />
              </View>
            )
          : undefined,
      }}
    />
  );

  if (authLoading || loading) {
    return (
      <ScreenContainer scroll={false}>
        <RowsSkeleton rows={6} />
      </ScreenContainer>
    );
  }

  if (!list) {
    return (
      <StatusView
        icon="basket-outline"
        title="List not found"
        description="This grocery list may have been deleted."
        actions={[{ label: "Your grocery lists", onPress: () => router.replace("/grocery") }]}
      />
    );
  }

  const progress = items.length ? inBasket.length / items.length : 0;
  const allDone = items.length > 0 && toBuy.length === 0;

  return (
    <>
      {header}
      <ScreenContainer>
        <Pressable
          onPress={() => {
            setNameDraft(list.name);
            setRenameOpen(true);
          }}
          accessibilityRole="button"
          accessibilityHint="Rename this list"
        >
          <Text variant="title">{list.name}</Text>
        </Pressable>
        <Text variant="caption" tone="muted" className="mt-1">
          Created {formatRelative(list.createdAt)}
        </Text>

        {/* Progress */}
        <View className={cn("mt-5 rounded-card p-4", allDone ? "bg-success-soft" : "bg-surface")}>
          <View className="flex-row items-end justify-between">
            <View className="flex-row items-baseline gap-1.5">
              <Text variant="raw" className="font-serif text-[30px] leading-[34px] text-ink">
                {inBasket.length}
              </Text>
              <Text variant="bodySm" tone="muted">
                of {items.length} in the basket
              </Text>
            </View>
            {allDone ? (
              <View className="flex-row items-center gap-1">
                <Icon name="checkmark-circle" size={18} color="success" />
                <Text variant="label" tone="success">
                  All done
                </Text>
              </View>
            ) : null}
          </View>
          <ProgressBar value={progress} className="mt-3" accessibilityLabel="Shopping progress" />
        </View>

        {/* Add item */}
        <View className="mt-5 flex-row items-start gap-2">
          <Input
            value={newItemQuantity}
            onChangeText={setNewItemQuantity}
            placeholder="Qty"
            className="w-[84px]"
            accessibilityLabel="Quantity"
            returnKeyType="next"
          />
          <Input
            value={newItemName}
            onChangeText={setNewItemName}
            placeholder="Add an item"
            icon="add"
            className="flex-1"
            accessibilityLabel="Item name"
            returnKeyType="done"
            onSubmitEditing={handleAddItem}
            submitBehavior="submit"
          />
          <IconButton
            icon="arrow-up"
            variant="solid"
            color={colors.onPrimary}
            loading={addingItem}
            disabled={!newItemName.trim() || addingItem}
            onPress={handleAddItem}
            accessibilityLabel="Add item"
            className={cn("mt-1", !newItemName.trim() && "opacity-40")}
          />
        </View>

        {items.length === 0 ? (
          <StatusView
            compact
            icon="list-outline"
            title="Nothing on this list"
            description="Add the first item above."
            className="mt-8"
          />
        ) : null}

        {toBuy.length > 0 ? (
          <View className="mt-6">
            <Text variant="overline" tone="muted" className="mb-2">
              To buy · {toBuy.length}
            </Text>
            <AnimatedView layout={LinearTransition} className="overflow-hidden rounded-card bg-surface">
              {toBuy.map((item, i) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  last={i === toBuy.length - 1}
                  onToggle={() => handleToggle(item)}
                  onRemove={() => handleRemoveItem(item.id)}
                />
              ))}
            </AnimatedView>
          </View>
        ) : null}

        {inBasket.length > 0 ? (
          <AnimatedView layout={LinearTransition} className="mt-6">
            <View className="mb-2 flex-row items-center justify-between">
              <Text variant="overline" tone="muted">
                In the basket · {inBasket.length}
              </Text>
              <Pressable onPress={clearBasket} hitSlop={8} accessibilityRole="button">
                <Text variant="label" tone="secondary">
                  Clear
                </Text>
              </Pressable>
            </View>
            <View className="overflow-hidden rounded-card bg-sunken">
              {inBasket.map((item, i) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  last={i === inBasket.length - 1}
                  onToggle={() => handleToggle(item)}
                  onRemove={() => handleRemoveItem(item.id)}
                />
              ))}
            </View>
          </AnimatedView>
        ) : null}

        {list.recipeId ? (
          <Button
            variant="ghost"
            icon="book-outline"
            className="mt-6 self-center"
            onPress={() => router.push(`/recipes/${list.recipeId}`)}
          >
            View recipe
          </Button>
        ) : null}
      </ScreenContainer>

      <Sheet
        visible={renameOpen}
        onClose={() => setRenameOpen(false)}
        title="Rename list"
        footer={
          <Button fullWidth size="lg" loading={renaming} disabled={!nameDraft.trim()} onPress={handleRename}>
            Save name
          </Button>
        }
      >
        <Input
          value={nameDraft}
          onChangeText={setNameDraft}
          autoFocus
          placeholder="List name"
          returnKeyType="done"
          onSubmitEditing={handleRename}
          maxLength={80}
        />
      </Sheet>
    </>
  );
}
