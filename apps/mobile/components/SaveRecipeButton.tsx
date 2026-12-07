import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useAnimatedStyle, useSharedValue, withSequence, withSpring } from "react-native-reanimated";
import { AnimatedView } from "@/components/ui/animated";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Sheet } from "@/components/ui/Modal";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { api, type RecipeCollection } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";
import { haptics } from "@/lib/haptics";
import { useSaved } from "@/lib/saved-context";
import { useColors } from "@/lib/theme-context";
import { useToast } from "@/lib/toast-context";

/**
 * The one save control used everywhere. Tapping saves the recipe (straight
 * into the "Add recipes" target collection when one is active) and opens a
 * sheet to tick collections, create one, or unsave.
 *
 * - `variant="icon"`: frosted bookmark over a recipe photo
 * - `variant="action"`: icon-over-label action (recipe screen action row)
 */
export function SaveRecipeButton({
  recipeId,
  variant = "icon",
  className,
}: {
  recipeId: string;
  variant?: "icon" | "action";
  className?: string;
}) {
  const { user } = useAuth();
  const colors = useColors();
  const toast = useToast();
  const { isSaved, markSaved, targetCollection } = useSaved();
  const saved = isSaved(recipeId);
  const [inCollections, setInCollections] = useState<Set<string>>(new Set());
  const [collections, setCollections] = useState<RecipeCollection[] | null>(null);
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // A little "pop" whenever the bookmark becomes filled.
  const pop = useSharedValue(1);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  useEffect(() => {
    if (saved) pop.value = withSequence(withSpring(1.25, { damping: 6, stiffness: 400 }), withSpring(1));
  }, [saved, pop]);

  async function handlePress() {
    if (!user) {
      router.push("/(auth)/login");
      return;
    }
    haptics.impact();
    setNotice(null);
    setOpen(true);

    const statePromise = api.getSavedState(recipeId).catch(() => null);
    api.getCollections().then(setCollections).catch(() => setCollections([]));

    const target = targetCollection;
    const state = await statePromise;
    const memberOf = new Set(state?.collectionIds ?? []);
    const alreadySaved = state?.saved ?? saved;

    try {
      if (target && !memberOf.has(target.id)) {
        // "Add recipes" mode: file it into the collection (this also saves it).
        markSaved(recipeId, true);
        await api.addToCollection(target.id, recipeId);
        memberOf.add(target.id);
        setNotice(`Added to ${target.name}`);
      } else if (!alreadySaved) {
        markSaved(recipeId, true);
        await api.saveRecipe(recipeId);
      } else {
        markSaved(recipeId, true);
      }
      setInCollections(memberOf);
    } catch (err) {
      markSaved(recipeId, alreadySaved);
      setOpen(false);
      toast.fromError(err, "Couldn't save the recipe");
    }
  }

  async function toggleCollection(c: RecipeCollection) {
    haptics.select();
    const has = inCollections.has(c.id);
    const previous = inCollections;
    const next = new Set(inCollections);
    if (has) next.delete(c.id);
    else next.add(c.id);
    setInCollections(next);
    try {
      if (has) await api.removeFromCollection(c.id, recipeId);
      else await api.addToCollection(c.id, recipeId);
    } catch (err) {
      setInCollections(previous);
      toast.fromError(err, "Couldn't update the collection");
    }
  }

  async function createCollection() {
    const name = newName.trim();
    if (!name) return;
    setBusy(true);
    try {
      const created = await api.createCollection(name);
      await api.addToCollection(created.id, recipeId);
      setCollections((prev) => [{ ...created, recipeCount: 1 }, ...(prev ?? [])]);
      setInCollections((prev) => new Set(prev).add(created.id));
      setNewName("");
      haptics.success();
    } catch (err) {
      toast.fromError(err, "Couldn't create the collection");
    } finally {
      setBusy(false);
    }
  }

  async function unsave() {
    setBusy(true);
    try {
      await api.unsaveRecipe(recipeId);
      markSaved(recipeId, false);
      setInCollections(new Set());
      setOpen(false);
      toast.show("Removed from your cookbook");
    } catch (err) {
      toast.fromError(err, "Couldn't remove the recipe");
    } finally {
      setBusy(false);
    }
  }

  const label = saved ? "Saved — change collections" : "Save recipe";

  return (
    <>
      {variant === "icon" ? (
        <PressableScale
          onPress={handlePress}
          hitSlop={8}
          scaleTo={0.88}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ selected: saved }}
          className={cn(
            "h-9 w-9 items-center justify-center rounded-full",
            saved ? "bg-cream" : "bg-black/30",
            className
          )}
        >
          <AnimatedView style={popStyle}>
            <Icon name={saved ? "bookmark" : "bookmark-outline"} size={17} color={saved ? "#174D32" : "#FFFFFF"} />
          </AnimatedView>
        </PressableScale>
      ) : (
        <PressableScale
          onPress={handlePress}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ selected: saved }}
          className={cn("flex-1 items-center gap-1.5", className)}
        >
          <View className={cn("h-12 w-12 items-center justify-center rounded-full", saved ? "bg-primary" : "bg-sunken")}>
            <AnimatedView style={popStyle}>
              <Icon name={saved ? "bookmark" : "bookmark-outline"} size={21} color={saved ? colors.onPrimary : colors.ink} />
            </AnimatedView>
          </View>
          <Text variant="caption" tone={saved ? "primary" : "soft"}>
            {saved ? "Saved" : "Save"}
          </Text>
        </PressableScale>
      )}

      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Saved to your cookbook"
        subtitle="File it into collections to find it faster."
      >
        {notice ? (
          <View className="mb-3 flex-row items-center gap-2 rounded-xl bg-primary-soft px-3 py-2.5">
            <Icon name="checkmark-circle" size={18} color="primary" />
            <Text variant="label" tone="primary">
              {notice}
            </Text>
          </View>
        ) : null}

        {collections === null ? (
          <ActivityIndicator className="my-6" color={colors.primary} />
        ) : collections.length === 0 ? (
          <Text variant="bodySm" tone="muted" className="mb-2">
            No collections yet — start one below.
          </Text>
        ) : (
          <View className="mb-2">
            {collections.map((c) => {
              const checked = inCollections.has(c.id);
              return (
                <Pressable
                  key={c.id}
                  onPress={() => toggleCollection(c)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  className="flex-row items-center gap-3 border-b border-line py-3.5"
                >
                  <View className="h-10 w-10 items-center justify-center rounded-xl bg-sunken">
                    <Icon name="albums-outline" size={18} color="inkSoft" />
                  </View>
                  <View className="flex-1">
                    <Text variant="label" className="text-[15px]" numberOfLines={1}>
                      {c.name}
                    </Text>
                    <Text variant="caption" tone="muted">
                      {`${c.recipeCount} recipe${c.recipeCount === 1 ? "" : "s"}`}
                    </Text>
                  </View>
                  <View
                    className={cn(
                      "h-6 w-6 items-center justify-center rounded-full border-2",
                      checked ? "border-primary bg-primary" : "border-line-strong"
                    )}
                  >
                    {checked ? <Icon name="checkmark" size={14} color={colors.onPrimary} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        <View className="mt-3 flex-row items-center gap-2">
          <Input
            className="flex-1"
            icon="add"
            placeholder="New collection, e.g. Sunday lunch"
            value={newName}
            onChangeText={setNewName}
            maxLength={60}
            onSubmitEditing={createCollection}
            returnKeyType="done"
          />
          <Button onPress={createCollection} loading={busy} disabled={!newName.trim()}>
            Create
          </Button>
        </View>

        <View className="mt-6 flex-row items-center justify-between">
          <Pressable
            hitSlop={8}
            onPress={() => {
              setOpen(false);
              router.push("/(tabs)/saved");
            }}
            className="flex-row items-center gap-1.5"
          >
            <Icon name="book-outline" size={16} color="primary" />
            <Text variant="label" tone="primary">
              Open cookbook
            </Text>
          </Pressable>
          <Pressable onPress={unsave} disabled={busy} hitSlop={8} className="flex-row items-center gap-1.5">
            <Icon name="bookmark-outline" size={16} color="error" />
            <Text variant="label" tone="error">
              Unsave
            </Text>
          </Pressable>
        </View>
      </Sheet>
    </>
  );
}
