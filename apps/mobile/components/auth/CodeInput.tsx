import { forwardRef, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { useColors } from "@/lib/theme-context";

export const CODE_LENGTH = 6;

/**
 * Six digit boxes drawn over one real TextInput, so typing, pasting a whole
 * code and OS one-time-code autofill all work. Non-digits are dropped.
 */
export const CodeInput = forwardRef<
  TextInput,
  { value: string; onChange: (code: string) => void; invalid?: boolean; editable?: boolean }
>(function CodeInput({ value, onChange, invalid = false, editable = true }, ref) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, CODE_LENGTH - 1);

  return (
    <Pressable
      onPress={() => (ref && typeof ref !== "function" ? ref.current?.focus() : undefined)}
      accessible={false}
      className="relative"
    >
      <View className="flex-row justify-between gap-2" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {Array.from({ length: CODE_LENGTH }, (_, i) => {
          const digit = value[i] ?? "";
          const isActive = focused && editable && i === active;
          return (
            <View
              key={i}
              className={cn(
                "h-[58px] flex-1 items-center justify-center rounded-control border bg-surface",
                invalid ? "border-error" : isActive ? "border-primary" : digit ? "border-line-strong" : "border-line",
                !editable && "opacity-60"
              )}
            >
              <Text variant="raw" className="font-sans-semibold text-[24px] leading-[30px] text-ink">
                {digit}
              </Text>
              {isActive && !digit ? <View className="absolute h-6 w-[2px] rounded-full bg-primary" /> : null}
            </View>
          );
        })}
      </View>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, "").slice(0, CODE_LENGTH))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        editable={editable}
        keyboardType="number-pad"
        inputMode="numeric"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        importantForAutofill="yes"
        maxLength={CODE_LENGTH}
        caretHidden
        selectionColor="transparent"
        cursorColor={colors.primary}
        accessibilityLabel="6-digit code from the email"
        accessibilityHint={`${value.length} of ${CODE_LENGTH} digits entered`}
        // Covers the boxes (invisible) so taps and long-press paste land on it.
        className="absolute inset-0 text-transparent"
        style={{ opacity: 0.02 }}
      />
    </Pressable>
  );
});
