import { useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, TextInput, View, type TextInputProps } from "react-native";
import { Chip } from "@/components/ui/Chip";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { useColors } from "@/lib/theme-context";
import type { Ingredient, Step } from "@/lib/types";

/** A titled block of the recipe editor. */
export function EditorSection({
  icon,
  title,
  subtitle,
  action,
  children,
  className,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <View className={cn("rounded-card bg-surface p-5", className)}>
      <View className="mb-4 flex-row items-center gap-3">
        <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
          <Icon name={icon} size={18} color="primary" />
        </View>
        <View className="flex-1">
          <Text variant="subheading">{title}</Text>
          {subtitle ? (
            <Text variant="caption" tone="muted">
              {subtitle}
            </Text>
          ) : null}
        </View>
        {action}
      </View>
      {children}
    </View>
  );
}

/** Compact inline field for editor rows. */
export function RowField({ className, multiline, onFocus, onBlur, ...props }: TextInputProps & { className?: string }) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={colors.muted}
      selectionColor={colors.primary}
      multiline={multiline}
      maxFontSizeMultiplier={1.5}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      className={cn(
        "rounded-xl border bg-background px-3 font-sans text-[15px] text-ink",
        multiline ? "min-h-[64px] py-2.5 leading-[22px]" : "h-11",
        focused ? "border-primary" : "border-line",
        className
      )}
      style={multiline ? { textAlignVertical: "top" } : undefined}
      {...props}
    />
  );
}

function RemoveButton({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={label} className="h-11 w-9 items-center justify-center">
      <Icon name="remove-circle-outline" size={20} color="muted" />
    </Pressable>
  );
}

function AddButton({ onPress, disabled, label }: { onPress: () => void; disabled?: boolean; label: string }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={cn("h-11 w-11 items-center justify-center rounded-xl", disabled ? "bg-sunken" : "bg-primary")}
    >
      <Icon name="add" size={22} color={disabled ? colors.muted : colors.onPrimary} />
    </Pressable>
  );
}

/** Editable quantity + name rows with an "add" row at the end. */
export function IngredientEditor({ ingredients, onChange }: { ingredients: Ingredient[]; onChange: (next: Ingredient[]) => void }) {
  const [qty, setQty] = useState("");
  const [name, setName] = useState("");

  function add() {
    if (!name.trim()) return;
    onChange([...ingredients, { name: name.trim(), quantity: qty.trim() }]);
    setQty("");
    setName("");
  }

  return (
    <View className="gap-2.5">
      {ingredients.map((ing, idx) => (
        <View key={idx} className="flex-row items-center gap-2">
          <RowField
            value={ing.quantity}
            onChangeText={(v) => onChange(ingredients.map((x, i) => (i === idx ? { ...x, quantity: v } : x)))}
            placeholder="Qty"
            accessibilityLabel={`Quantity for ingredient ${idx + 1}`}
            className="w-24"
          />
          <RowField
            value={ing.name}
            onChangeText={(v) => onChange(ingredients.map((x, i) => (i === idx ? { ...x, name: v } : x)))}
            placeholder="Ingredient"
            accessibilityLabel={`Ingredient ${idx + 1}`}
            className="flex-1"
          />
          <RemoveButton label={`Remove ${ing.name || "ingredient"}`} onPress={() => onChange(ingredients.filter((_, i) => i !== idx))} />
        </View>
      ))}
      <View className="mt-1 flex-row items-center gap-2 border-t border-dashed border-line pt-3.5">
        <RowField value={qty} onChangeText={setQty} placeholder="Qty" accessibilityLabel="New ingredient quantity" className="w-24" />
        <RowField
          value={name}
          onChangeText={setName}
          onSubmitEditing={add}
          returnKeyType="done"
          placeholder="Add an ingredient"
          accessibilityLabel="New ingredient name"
          className="flex-1"
        />
        <AddButton onPress={add} disabled={!name.trim()} label="Add ingredient" />
      </View>
    </View>
  );
}

/** Numbered step editor; optional per-step "polish with AI". */
export function StepEditor({
  steps,
  onChange,
  onPolish,
  polishingIndex,
}: {
  steps: Step[];
  onChange: (next: Step[]) => void;
  onPolish?: (index: number) => void;
  polishingIndex?: number | null;
}) {
  const colors = useColors();
  const [draft, setDraft] = useState("");

  function add() {
    if (!draft.trim()) return;
    onChange([...steps, { stepNumber: steps.length + 1, instructionText: draft.trim() }]);
    setDraft("");
  }

  return (
    <View className="gap-3">
      {steps.map((step, idx) => (
        <View key={idx} className="flex-row gap-3">
          <View className="mt-2 h-7 w-7 items-center justify-center rounded-full bg-primary-soft">
            <Text variant="raw" tone="primary" className="font-serif-bold text-[13px] leading-[16px]">
              {String(idx + 1)}
            </Text>
          </View>
          <View className="flex-1">
            <RowField
              value={step.instructionText}
              onChangeText={(v) => onChange(steps.map((s, i) => (i === idx ? { ...s, instructionText: v } : s)))}
              multiline
              accessibilityLabel={`Step ${idx + 1}`}
            />
            <View className="mt-1.5 flex-row justify-end gap-4">
              {onPolish ? (
                <Pressable
                  onPress={() => onPolish(idx)}
                  disabled={polishingIndex === idx || !step.instructionText.trim()}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Polish step ${idx + 1} with AI`}
                  className="flex-row items-center gap-1"
                >
                  {polishingIndex === idx ? <ActivityIndicator size="small" color={colors.secondary} /> : <Icon name="sparkles" size={14} color="secondary" />}
                  <Text variant="caption" tone="secondary">
                    {polishingIndex === idx ? "Polishing…" : "Polish"}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => onChange(steps.filter((_, i) => i !== idx).map((s, i) => ({ ...s, stepNumber: i + 1 })))}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Remove step ${idx + 1}`}
                className="flex-row items-center gap-1"
              >
                <Icon name="trash-outline" size={14} color="muted" />
                <Text variant="caption" tone="muted">
                  Remove
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      ))}
      <View className="flex-row items-start gap-2 border-t border-dashed border-line pt-3.5">
        <RowField
          value={draft}
          onChangeText={setDraft}
          placeholder={steps.length ? "Add the next step" : "Describe the first step"}
          accessibilityLabel="New step"
          multiline
          className="flex-1"
        />
        <AddButton onPress={add} disabled={!draft.trim()} label="Add step" />
      </View>
    </View>
  );
}

/** Tag chips with an inline "add tag" field. */
export function TagEditor({ tags, onChange }: { tags: string[]; onChange: (next: string[]) => void }) {
  const [draft, setDraft] = useState("");

  function add() {
    const parts = draft
      .split(",")
      .map((t) => t.trim().replace(/^#/, ""))
      .filter(Boolean);
    if (parts.length === 0) return;
    const seen = new Set(tags.map((t) => t.toLowerCase()));
    onChange([...tags, ...parts.filter((p) => !seen.has(p.toLowerCase()))]);
    setDraft("");
  }

  return (
    <View>
      {tags.length > 0 ? (
        <View className="mb-3 flex-row flex-wrap gap-2">
          {tags.map((t) => (
            <Chip key={t} size="sm" label={`#${t}`} onRemove={() => onChange(tags.filter((x) => x !== t))} />
          ))}
        </View>
      ) : null}
      <View className="flex-row items-center gap-2">
        <RowField
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={add}
          returnKeyType="done"
          autoCapitalize="none"
          placeholder="e.g. south indian, weeknight, vegan"
          accessibilityLabel="Add tags"
          className="flex-1"
        />
        <AddButton onPress={add} disabled={!draft.trim()} label="Add tag" />
      </View>
    </View>
  );
}
