import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { useAnimatedStyle, useSharedValue, withSequence, withSpring } from "react-native-reanimated";
import { AnimatedView } from "@/components/ui/animated";
import { Badge } from "@/components/ui/Badge";
import { Icon, type IconName } from "@/components/ui/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { detectTimer } from "@/lib/cook-timers";
import { difficultyLabel, formatMinutes, HEALTH_BADGE_LABEL } from "@/lib/format";
import { haptics } from "@/lib/haptics";
import { useColors } from "@/lib/theme-context";
import type { HealthBadge, Ingredient, Nutrition, Step } from "@/lib/types";

/** The at-a-glance strip under the title: time · level · ingredients · steps. */
export function RecipeFacts({
  minutes,
  difficulty,
  ingredients,
  steps,
}: {
  minutes: number | null | undefined;
  difficulty: string | null | undefined;
  ingredients: number;
  steps: number;
}) {
  const facts: { icon: IconName; value: string; label: string }[] = [
    { icon: "time-outline", value: formatMinutes(minutes) ?? "—", label: "Total time" },
    { icon: "speedometer-outline", value: difficultyLabel(difficulty) ?? "—", label: "Level" },
    { icon: "basket-outline", value: String(ingredients), label: "Ingredients" },
    { icon: "list-outline", value: String(steps), label: "Steps" },
  ];
  return (
    <View className="flex-row rounded-card bg-surface py-4">
      {facts.map((f, i) => (
        <View
          key={f.label}
          className={cn("flex-1 items-center px-1", i > 0 && "border-l border-line")}
          accessible
          accessibilityLabel={`${f.label}: ${f.value}`}
        >
          <Icon name={f.icon} size={18} color="secondary" />
          <Text variant="label" className="mt-1.5 text-center" numberOfLines={1}>
            {f.value}
          </Text>
          <Text variant="caption" tone="muted" className="text-[11px]" numberOfLines={1}>
            {f.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Round icon-over-label action used in the recipe action row. */
export function ActionButton({
  icon,
  label,
  onPress,
  active,
  disabled,
  accessibilityLabel,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const colors = useColors();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: !!active, disabled: !!disabled }}
      className={cn("flex-1 items-center gap-1.5", disabled && "opacity-50")}
    >
      <View className={cn("h-12 w-12 items-center justify-center rounded-full", active ? "bg-primary" : "bg-sunken")}>
        <Icon name={icon} size={21} color={active ? colors.onPrimary : colors.ink} />
      </View>
      <Text variant="caption" tone={active ? "primary" : "soft"} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

/** Like action with a springy heart. */
export function LikeAction({ liked, count, onPress }: { liked: boolean; count: number; onPress: () => void }) {
  const colors = useColors();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const prev = useRef(liked);

  useEffect(() => {
    if (liked && !prev.current) scale.value = withSequence(withSpring(1.35, { damping: 5, stiffness: 420 }), withSpring(1));
    prev.current = liked;
  }, [liked, scale]);

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={liked ? `Unlike, ${count} likes` : `Like, ${count} likes`}
      accessibilityState={{ selected: liked }}
      className="flex-1 items-center gap-1.5"
    >
      <View className={cn("h-12 w-12 items-center justify-center rounded-full", liked ? "bg-secondary-soft" : "bg-sunken")}>
        <AnimatedView style={style}>
          <Icon name={liked ? "heart" : "heart-outline"} size={22} color={liked ? colors.secondary : colors.ink} />
        </AnimatedView>
      </View>
      <Text variant="caption" tone={liked ? "secondary" : "soft"}>
        {count > 0 ? String(count) : "Like"}
      </Text>
    </PressableScale>
  );
}

/** Ingredients as a tickable checklist (local only — a cook's scratchpad). */
export function IngredientChecklist({ ingredients }: { ingredients: Ingredient[] }) {
  const colors = useColors();
  const [checked, setChecked] = useState<Set<number>>(new Set());

  if (ingredients.length === 0) {
    return (
      <Text variant="body" tone="muted" className="py-6 text-center">
        No ingredients listed.
      </Text>
    );
  }

  return (
    <View>
      <View className="mb-2 flex-row items-center justify-between">
        <Text variant="caption" tone={checked.size === ingredients.length ? "success" : "muted"}>
          {checked.size === ingredients.length
            ? "Everything's ready. Time to cook!"
            : checked.size > 0
              ? `${checked.size} of ${ingredients.length} ready`
              : "Tap to tick off as you gather"}
        </Text>
        {checked.size > 0 ? (
          <Pressable onPress={() => setChecked(new Set())} hitSlop={8} accessibilityRole="button">
            <Text variant="caption" tone="primary">
              Clear
            </Text>
          </Pressable>
        ) : null}
      </View>
      {checked.size > 0 ? (
        <ProgressBar value={checked.size / ingredients.length} className="mb-1" accessibilityLabel="Ingredients gathered" />
      ) : null}
      {ingredients.map((ing, idx) => {
        const done = checked.has(idx);
        return (
          <Pressable
            key={`${ing.name}-${idx}`}
            onPress={() => {
              haptics.select();
              setChecked((prev) => {
                const next = new Set(prev);
                if (next.has(idx)) next.delete(idx);
                else next.add(idx);
                return next;
              });
            }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: done }}
            accessibilityLabel={`${ing.quantity} ${ing.name}`}
            className={cn("flex-row items-center gap-3.5 py-3.5", idx < ingredients.length - 1 && "border-b border-line")}
          >
            <View
              className={cn(
                "h-6 w-6 items-center justify-center rounded-lg border-2",
                done ? "border-primary bg-primary" : "border-line-strong"
              )}
            >
              {done ? <Icon name="checkmark" size={15} color={colors.onPrimary} /> : null}
            </View>
            <Text variant="body" className={cn("flex-1", done && "line-through opacity-50")}>
              {ing.name}
            </Text>
            {ing.quantity ? (
              <Text variant="label" tone="soft" className={cn("max-w-[40%] text-right", done && "opacity-50")}>
                {ing.quantity}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Numbered method as a vertical timeline. */
export function MethodSteps({ steps, showTimers = false }: { steps: Step[]; showTimers?: boolean }) {
  if (steps.length === 0) {
    return (
      <Text variant="body" tone="muted" className="py-6 text-center">
        No steps yet.
      </Text>
    );
  }
  return (
    <View>
      {steps.map((step, idx) => {
        const last = idx === steps.length - 1;
        return (
          <View key={`${step.stepNumber}-${idx}`} className="flex-row gap-4">
            <View className="items-center">
              <View className="h-9 w-9 items-center justify-center rounded-full bg-primary-soft">
                <Text variant="raw" tone="primary" className="font-serif-bold text-[16px] leading-[20px]">
                  {String(step.stepNumber || idx + 1)}
                </Text>
              </View>
              {!last ? <View className="my-1 w-0.5 flex-1 rounded-full bg-line" /> : null}
            </View>
            <View className={cn("flex-1 pt-1.5", !last && "pb-7")}>
              <Text variant="overline" tone="muted" className="mb-1.5">
                {`Step ${step.stepNumber || idx + 1}`}
              </Text>
              <Text variant="bodyLg">{step.instructionText}</Text>
              {showTimers ? <StepTimerHint text={step.instructionText} /> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** "⏱ 10 minutes" hint when a step mentions a duration (cooking mode turns it into a live timer). */
function StepTimerHint({ text }: { text: string }) {
  const timer = detectTimer(text);
  if (!timer) return null;
  return (
    <View className="mt-2.5 flex-row items-center gap-1.5 self-start rounded-full bg-accent-soft px-3 py-1.5">
      <Icon name="timer-outline" size={14} color="onAccent" />
      <Text variant="raw" tone="none" className="font-sans-bold text-[12px] leading-[16px] text-on-accent">
        {timer.label}
      </Text>
    </View>
  );
}

/** Estimated nutrition + dietary badges (only when the server has them). */
export function NutritionPanel({ nutrition, badges }: { nutrition: Nutrition | null | undefined; badges: HealthBadge[] | undefined }) {
  const items = nutrition
    ? [
        { label: "Calories", value: nutrition.calories, unit: "kcal" },
        { label: "Protein", value: nutrition.proteinG, unit: "g" },
        { label: "Carbs", value: nutrition.carbsG, unit: "g" },
        { label: "Fat", value: nutrition.fatG, unit: "g" },
      ].filter((i) => i.value !== null && i.value !== undefined)
    : [];
  if (items.length === 0 && !badges?.length) return null;

  return (
    <View className="rounded-card bg-surface p-5">
      <View className="flex-row items-center gap-2">
        <Icon name="nutrition-outline" size={18} color="botanical" />
        <Text variant="subheading">Nutrition</Text>
        <Text variant="caption" tone="muted">
          · estimated
        </Text>
      </View>
      {items.length > 0 ? (
        <View className="mt-4 flex-row">
          {items.map((i, idx) => (
            <View key={i.label} className={cn("flex-1 items-center", idx > 0 && "border-l border-line")}>
              <Text variant="raw" className="font-serif text-[22px] leading-[28px]">
                {String(i.value)}
                <Text variant="caption" tone="muted">{` ${i.unit}`}</Text>
              </Text>
              <Text variant="caption" tone="muted">
                {i.label}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {badges?.length ? (
        <View className="mt-4 flex-row flex-wrap gap-2">
          {badges.map((b) => (
            <Badge key={b} tone="success" icon="leaf">
              {HEALTH_BADGE_LABEL[b] ?? b}
            </Badge>
          ))}
        </View>
      ) : null}
    </View>
  );
}
