import { forwardRef, useEffect, useState, type ReactNode } from "react";
import { TextInput, View, type TextInputProps } from "react-native";
import {
  FadeIn,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { AnimatedView } from "@/components/ui/animated";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { useColors } from "@/lib/theme-context";

export type InputProps = TextInputProps & {
  label?: string;
  /** Helper text under the field. */
  hint?: string;
  /** Validation message; also turns the border red. */
  error?: string | null;
  /** Error border without a message (when the explanation is shown elsewhere). */
  invalid?: boolean;
  icon?: IconName;
  /** Element rendered inside the field on the right (e.g. a visibility toggle). */
  trailing?: ReactNode;
  className?: string;
  /** Classes for the outer field box (border/background). */
  boxClassName?: string;
};

/**
 * Text field with label, icon, hint and inline error. Multiline grows into a
 * text area. Focus eases the border to forest green (no glow); an error swaps
 * it for the error colour and fades in an icon + message below, so errors are
 * never shown by colour alone.
 */
export const Input = forwardRef<TextInput, InputProps>(function Input(
  {
    label,
    hint,
    error,
    invalid = false,
    icon,
    trailing,
    multiline,
    className,
    boxClassName,
    onFocus,
    onBlur,
    editable = true,
    ...props
  },
  ref,
) {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const focus = useSharedValue(0);

  useEffect(() => {
    focus.value = reduceMotion
      ? focused
        ? 1
        : 0
      : withTiming(focused ? 1 : 0, { duration: 160 });
  }, [focused, reduceMotion, focus]);

  const line = colors.line;
  const primary = colors.primary;
  const errorColor = colors.error;
  const hasError = !!error || invalid;
  const border = useAnimatedStyle(() => ({
    borderColor: hasError
      ? errorColor
      : interpolateColor(focus.value, [0, 1], [line, primary]),
  }));

  return (
    <View className={className}>
      {label ? (
        <Text
          variant="raw"
          tone="soft"
          className="mb-2 font-sans-medium text-[13.5px] leading-[18px]"
        >
          {label}
        </Text>
      ) : null}
      <AnimatedView
        className={cn(
          "flex-row rounded-control border px-3.5",
          multiline ? "items-start py-3" : "h-[52px] items-center",
          editable ? "bg-surface" : "bg-sunken",
          boxClassName,
        )}
        style={border}
      >
        {icon ? (
          <View className={cn("mr-2.5", multiline && "mt-0.5")}>
            <Icon
              name={icon}
              size={18}
              color={
                hasError
                  ? colors.error
                  : focused
                    ? colors.primary
                    : colors.muted
              }
            />
          </View>
        ) : null}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.muted}
          selectionColor={colors.primary}
          cursorColor={colors.primary}
          multiline={multiline}
          editable={editable}
          accessibilityLabel={props.accessibilityLabel ?? label}
          accessibilityHint={error ?? hint}
          accessibilityState={{ disabled: !editable }}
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
            "flex-1 font-sans text-[15px] text-ink",
            multiline ? "min-h-[96px] leading-[22px]" : "h-full",
            !editable && "text-muted",
          )}
          style={multiline ? { textAlignVertical: "top" } : undefined}
          {...props}
        />
        {trailing}
      </AnimatedView>
      {error ? (
        <AnimatedView
          key={error}
          entering={FadeIn.duration(180)}
          accessibilityLiveRegion="polite"
          className="mt-1.5 flex-row items-center gap-1.5"
        >
          <Icon name="alert-circle" size={14} color="error" />
          <Text variant="caption" tone="error" className="flex-1">
            {error}
          </Text>
        </AnimatedView>
      ) : hint ? (
        <Text variant="caption" tone="muted" className="mt-1.5">
          {hint}
        </Text>
      ) : null}
    </View>
  );
});
