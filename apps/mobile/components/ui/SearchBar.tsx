import { forwardRef, useState } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";
import { Icon } from "@/components/ui/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { useColors } from "@/lib/theme-context";

const PLACEHOLDER = "Search recipes, ingredients, cuisines…";

/** Search field with focus ring and clear button. */
export const SearchBar = forwardRef<
  TextInput,
  TextInputProps & { value: string; onChangeText: (v: string) => void; className?: string }
>(function SearchBar({ value, onChangeText, className, placeholder = PLACEHOLDER, onFocus, onBlur, ...props }, ref) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View
      className={cn(
        "h-[52px] flex-row items-center rounded-2xl border bg-surface px-4",
        focused ? "border-primary" : "border-line",
        className
      )}
    >
      <Icon name="search" size={19} color={focused ? "primary" : "muted"} />
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        selectionColor={colors.primary}
        returnKeyType="search"
        autoCorrect={false}
        accessibilityLabel="Search recipes"
        maxFontSizeMultiplier={1.5}
        className="ml-2.5 h-full flex-1 font-sans text-[15px] text-ink"
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        {...props}
      />
      {value ? (
        <Pressable
          onPress={() => onChangeText("")}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          className="h-6 w-6 items-center justify-center rounded-full bg-sunken"
        >
          <Icon name="close" size={14} color="inkSoft" />
        </Pressable>
      ) : null}
    </View>
  );
});

/**
 * Search pill that opens Explore (Home). The filter button on the right opens
 * Explore's filters; both are real, separate touch targets.
 */
export function SearchEntry({
  onPress,
  onFilterPress,
  label = PLACEHOLDER,
}: {
  onPress: () => void;
  onFilterPress?: () => void;
  label?: string;
}) {
  return (
    <View className="flex-row items-center gap-2.5">
      <PressableScale
        onPress={onPress}
        scaleTo={0.985}
        accessibilityRole="search"
        accessibilityLabel="Search recipes, ingredients and cuisines"
        className="h-[52px] flex-1 flex-row items-center rounded-2xl border border-line bg-surface px-4"
      >
        <Icon name="search" size={19} color="muted" />
        <Text variant="body" tone="muted" className="ml-2.5 flex-1" numberOfLines={1}>
          {label}
        </Text>
      </PressableScale>
      {onFilterPress ? (
        <PressableScale
          onPress={onFilterPress}
          haptic
          accessibilityRole="button"
          accessibilityLabel="Filters"
          className="h-[52px] w-[52px] items-center justify-center rounded-2xl bg-primary"
        >
          <Icon name="options-outline" size={20} color="onPrimary" />
        </PressableScale>
      ) : null}
    </View>
  );
}
