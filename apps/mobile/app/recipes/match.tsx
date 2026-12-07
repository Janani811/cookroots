import { router } from "expo-router";
import { useMemo, useRef, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { FadeInDown } from "react-native-reanimated";
import { StatusView } from "@/components/StatusView";
import { AnimatedView } from "@/components/ui/animated";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { Skeleton } from "@/components/ui/Skeleton";
import { Text } from "@/components/ui/Text";
import { api } from "@/lib/api";
import { haptics } from "@/lib/haptics";
import type { MatchResult } from "@/lib/types";

/** Quick-add suggestions: common pantry items, not data. */
const STAPLES = ["Eggs", "Onion", "Garlic", "Tomato", "Rice", "Potato", "Milk", "Butter", "Chicken", "Lemon", "Ginger", "Flour"];

function splitIngredients(text: string) {
  return text
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function matchPercent(m: MatchResult) {
  const have = m.matchedIngredients?.length ?? 0;
  const total = have + (m.missingIngredients?.length ?? 0);
  return total ? Math.round((have / total) * 100) : 0;
}

function MatchCard({ match, index }: { match: MatchResult; index: number }) {
  const pct = matchPercent(match);
  const exact = match.matchType === "exact";
  return (
    <AnimatedView entering={FadeInDown.delay(Math.min(index, 6) * 60).springify()}>
      <Pressable
        onPress={() => router.push(`/recipes/${match.recipeId}`)}
        accessibilityRole="button"
        accessibilityLabel={`${match.title}, ${pct} percent match`}
        className="rounded-card bg-surface p-4 active:opacity-80"
      >
        <View className="flex-row items-start gap-3.5">
          <View
            className={`h-14 w-14 items-center justify-center rounded-2xl ${exact ? "bg-success-soft" : "bg-accent-soft"}`}
          >
            <Text variant="raw" tone="none" className={`font-sans-extrabold text-[17px] ${exact ? "text-success" : "text-on-accent"}`}>
              {pct}%
            </Text>
          </View>
          <View className="flex-1">
            <Text variant="heading" numberOfLines={2}>
              {match.title}
            </Text>
            <Badge tone={exact ? "success" : "accent"} icon={exact ? "checkmark-circle" : "ellipse-outline"} className="mt-1.5">
              {exact ? "You have everything" : `Missing ${match.missingIngredients?.length ?? 0}`}
            </Badge>
          </View>
          <Icon name="chevron-forward" size={18} color="muted" />
        </View>

        {match.matchedIngredients?.length ? (
          <View className="mt-3.5 flex-row gap-2">
            <Icon name="checkmark" size={16} color="success" />
            <Text variant="bodySm" tone="soft" className="flex-1">
              {match.matchedIngredients.join(", ")}
            </Text>
          </View>
        ) : null}
        {match.missingIngredients?.length ? (
          <View className="mt-1.5 flex-row gap-2">
            <Icon name="add" size={16} color="secondary" />
            <Text variant="bodySm" tone="muted" className="flex-1">
              {match.missingIngredients.join(", ")}
            </Text>
          </View>
        ) : null}
      </Pressable>
    </AnimatedView>
  );
}

/** "What can I cook?": build a list of what's in the kitchen and match it against recipes. */
export default function MatchIngredientsScreen() {
  const inputRef = useRef<TextInput>(null);
  const [draft, setDraft] = useState("");
  const [ingredients, setIngredients] = useState<string[]>([]);
  const [results, setResults] = useState<MatchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  const lower = useMemo(() => new Set(ingredients.map((i) => i.toLowerCase())), [ingredients]);
  const staples = STAPLES.filter((s) => !lower.has(s.toLowerCase()));

  function add(items: string[]) {
    const next = [...ingredients];
    const seen = new Set(lower);
    for (const item of items) {
      const key = item.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        next.push(item);
      }
    }
    if (next.length !== ingredients.length) haptics.select();
    setIngredients(next);
    setError("");
  }

  function commitDraft() {
    const items = splitIngredients(draft);
    if (items.length) add(items);
    setDraft("");
  }

  function handleDraftChange(text: string) {
    // A typed comma commits the chip.
    if (/[,\n]/.test(text)) {
      const parts = text.split(/[,\n]/);
      const rest = parts.pop() ?? "";
      add(parts.map((p) => p.trim()).filter(Boolean));
      setDraft(rest);
    } else {
      setDraft(text);
    }
  }

  async function handleSearch() {
    const list = [...ingredients, ...splitIngredients(draft)];
    if (draft.trim()) commitDraft();
    if (list.length === 0) {
      setError("Add at least one ingredient");
      inputRef.current?.focus();
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await api.matchIngredients(list);
      const sorted = (Array.isArray(data) ? data : []).sort((a, b) => matchPercent(b) - matchPercent(a));
      setResults(sorted);
      if (sorted.length) haptics.success();
    } catch {
      setError("Couldn't search recipes. Check your connection and try again.");
    } finally {
      setLoading(false);
      setSearched(true);
    }
  }

  const exactCount = results.filter((r) => r.matchType === "exact").length;

  return (
    <ScreenContainer>
      <View className="h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft">
        <Icon name="sparkles" size={22} color="onAccent" />
      </View>
      <Text variant="display" className="mt-4">
        What can I cook?
      </Text>
      <Text variant="bodyLg" tone="soft" className="mt-2">
        Add what's in your kitchen. We'll find recipes you can make now, or with just a few extras.
      </Text>

      <Input
        ref={inputRef}
        value={draft}
        onChangeText={handleDraftChange}
        onSubmitEditing={commitDraft}
        submitBehavior="submit"
        returnKeyType="done"
        placeholder="Type an ingredient, then press return"
        icon="leaf-outline"
        error={error || null}
        className="mt-6"
        autoCapitalize="none"
        accessibilityLabel="Add an ingredient"
      />

      {ingredients.length > 0 ? (
        <View className="mt-4">
          <View className="mb-2 flex-row items-center justify-between">
            <Text variant="overline" tone="muted">
              In your kitchen · {ingredients.length}
            </Text>
            <Pressable onPress={() => setIngredients([])} hitSlop={8} accessibilityRole="button">
              <Text variant="label" tone="secondary">
                Clear
              </Text>
            </Pressable>
          </View>
          <View className="flex-row flex-wrap gap-2">
            {ingredients.map((item) => (
              <Chip
                key={item}
                label={item}
                active
                onRemove={() => setIngredients((prev) => prev.filter((i) => i !== item))}
              />
            ))}
          </View>
        </View>
      ) : null}

      {staples.length > 0 ? (
        <View className="mt-5">
          <Text variant="overline" tone="muted" className="mb-2">
            Quick add
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {staples.map((s) => (
              <Chip key={s} label={s} icon="add" size="sm" dashed onPress={() => add([s])} />
            ))}
          </View>
        </View>
      ) : null}

      <Button size="lg" fullWidth icon="search" className="mt-6" onPress={handleSearch} loading={loading}>
        Find recipes
      </Button>

      {loading ? (
        <View className="mt-8 gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28 rounded-card" />
          ))}
        </View>
      ) : searched && results.length === 0 && !error ? (
        <StatusView
          compact
          icon="search-outline"
          title="No matches yet"
          description="Try adding a few more ingredients, or broader ones like “onion” instead of “red onion”."
          className="mt-6"
        />
      ) : results.length > 0 ? (
        <View className="mt-8">
          <Text variant="heading">
            {results.length} {results.length === 1 ? "recipe" : "recipes"}
          </Text>
          <Text variant="bodySm" tone="muted" className="mt-0.5">
            {exactCount > 0 ? `${exactCount} you can make right now` : "Each needs a few extras"}
          </Text>
          <View className="mt-4 gap-3">
            {results.map((m, i) => (
              <MatchCard key={m.recipeId} match={m} index={i} />
            ))}
          </View>
        </View>
      ) : null}
    </ScreenContainer>
  );
}
