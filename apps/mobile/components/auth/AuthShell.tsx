import { router } from "expo-router";
import { useEffect, useRef, type ReactNode } from "react";
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AnimatedView } from "@/components/ui/animated";
import { StatusBarScrim } from "@/components/ui/StatusBarScrim";
import { BrandMark } from "@/components/ui/BrandMark";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";

/** Room kept below the focused field when the keyboard is up (label of the next field / the CTA). */
const KEYBOARD_CLEARANCE = 132;

/**
 * Keeps whichever field has focus visible above the keyboard. Works whether
 * or not the OS resized the window: it measures the focused input inside the
 * scroll content and scrolls only if it would sit under the keyboard.
 */
function useScrollFocusedIntoView() {
  const scrollRef = useRef<ScrollView>(null);
  /** Wrapper inside the scroll content, so measurements are in content coordinates. */
  const contentRef = useRef<View>(null);
  const scrollY = useRef(0);
  const viewportHeight = useRef(0);

  useEffect(() => {
    const sub = Keyboard.addListener("keyboardDidShow", (e) => {
      // Let KeyboardAvoidingView apply its padding first.
      setTimeout(() => {
        const input = TextInput.State.currentlyFocusedInput();
        const content = contentRef.current;
        if (!input || !content) return;
        input.measureLayout(
          content,
          (_x, y, _w, h) => {
            const visible = Math.min(
              viewportHeight.current,
              e.endCoordinates.screenY,
            );
            const bottom = y + h + KEYBOARD_CLEARANCE;
            if (bottom > scrollY.current + visible) {
              scrollRef.current?.scrollTo({
                y: Math.max(0, bottom - visible),
                animated: true,
              });
            }
          },
          () => {},
        );
      }, 60);
    });
    return () => sub.remove();
  }, []);

  return {
    scrollRef,
    contentRef,
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollY.current = e.nativeEvent.contentOffset.y;
    },
    onLayout: (h: number) => {
      viewportHeight.current = h;
    },
  };
}

/**
 * Back control. Default: shown only when there is somewhere to go back to.
 * With `onBack` (an in-screen step, e.g. code → email) it is always shown and
 * Android's back button does the same thing.
 */
function BackButton({ onBack }: { onBack?: () => void }) {
  useEffect(() => {
    if (!onBack) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);

  if (!onBack && !router.canGoBack()) return null;
  return (
    <Pressable
      onPress={onBack ?? (() => router.back())}
      accessibilityRole="button"
      accessibilityLabel="Go back"
      hitSlop={4}
      className="-ml-2.5 h-11 w-11 items-center justify-center rounded-full active:bg-sunken"
    >
      <Icon name="arrow-back" size={22} color="ink" />
    </Pressable>
  );
}

/**
 * Shared frame for the auth screens: slim header (back + compact logo),
 * editorial serif headline with supporting copy, the form, and a footer that
 * settles at the bottom on tall phones and scrolls naturally on small ones.
 * `stateKey` re-runs the entrance when the body swaps (e.g. form → success).
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  stateKey,
  showBack = true,
  onBack,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  stateKey?: string;
  showBack?: boolean;
  /** Replaces the default back (router.back) for in-screen steps. */
  onBack?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compactType = width < 380;
  const { scrollRef, contentRef, onScroll, onLayout } =
    useScrollFocusedIntoView();

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 bg-background">
      <ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={32}
        onLayout={(e) => onLayout(e.nativeEvent.layout.height)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: insets.top + 6,
          paddingBottom: Math.max(insets.bottom, 16) + 8,
          paddingHorizontal: 24,
        }}
      >
        <View ref={contentRef} className="flex-1">
          {/* Header */}
          <View className="min-h-[44px] flex-row items-center">
            {showBack ? <BackButton onBack={onBack} /> : null}
          </View>
          <AnimatedView entering={FadeIn.duration(320)} className="mt-3">
            <BrandMark size={32} compact />
          </AnimatedView>

          {/* Headline */}
          <AnimatedView
            key={`head-${stateKey ?? ""}`}
            entering={FadeInDown.duration(380).withInitialValues({
              transform: [{ translateY: 10 }],
            })}
            className="mt-9"
          >
            <Text
              variant="raw"
              accessibilityRole="header"
              className={cn(
                "font-serif text-ink",
                compactType
                  ? "text-[29px] leading-[35px]"
                  : "text-[33px] leading-[40px]",
              )}
              style={{ letterSpacing: -0.4 }}
            >
              {title}
            </Text>
            {subtitle ? (
              typeof subtitle === "string" ? (
                <Text
                  variant="body"
                  tone="soft"
                  className="mt-2.5 max-w-[340px] text-[15.5px] leading-[23px]"
                >
                  {subtitle}
                </Text>
              ) : (
                <View className="mt-2.5">{subtitle}</View>
              )
            ) : null}
          </AnimatedView>

          {/* Form */}
          <AnimatedView
            key={`body-${stateKey ?? ""}`}
            entering={FadeInDown.duration(380)
              .delay(70)
              .withInitialValues({ transform: [{ translateY: 12 }] })}
            className="mt-8 gap-[18px]"
          >
            {children}
          </AnimatedView>

          <View className="min-h-[32px] flex-1" />
          {footer ? (
            <AnimatedView
              entering={FadeIn.duration(320).delay(140)}
              className="items-center pt-4"
            >
              {footer}
            </AnimatedView>
          ) : null}
        </View>
      </ScrollView>
      <StatusBarScrim />
    </KeyboardAvoidingView>
  );
}

/** "Question? Action" footer line; the action is the prominent, tappable part. */
export function AuthFooterLink({
  prompt,
  action,
  onPress,
}: {
  prompt: string;
  action: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={`${prompt} ${action}`}
      className="min-h-[44px] flex-row flex-wrap items-center justify-center gap-x-1.5 px-2 active:opacity-60"
    >
      <Text variant="body" tone="muted">
        {prompt}
      </Text>
      <Text
        variant="raw"
        className="font-sans-bold text-[15px] leading-[22px] text-primary underline"
      >
        {action}
      </Text>
    </Pressable>
  );
}

/** Inline banner for form-level errors and confirmations; fades in, announced to screen readers. */
export function FormNotice({
  tone = "error",
  icon,
  children,
  className,
}: {
  tone?: "error" | "success";
  icon?: IconName;
  children: ReactNode;
  className?: string;
}) {
  const error = tone === "error";
  return (
    <AnimatedView
      entering={FadeIn.duration(200)}
      accessibilityLiveRegion="polite"
      accessibilityRole={error ? "alert" : undefined}
      className={cn(
        "flex-row gap-2.5 rounded-control border p-3.5",
        error
          ? "border-error/25 bg-error-soft"
          : "border-success/25 bg-success-soft",
        className,
      )}
    >
      <Icon
        name={icon ?? (error ? "alert-circle" : "checkmark-circle")}
        size={18}
        color={error ? "error" : "success"}
      />
      <View className="flex-1">
        {typeof children === "string" ? (
          <Text variant="bodySm" tone={error ? "error" : "success"}>
            {children}
          </Text>
        ) : (
          children
        )}
      </View>
    </AnimatedView>
  );
}

/** "✓ At least 6 characters" requirement line, live as the user types. */
export function Requirement({
  met,
  label,
  failed = false,
}: {
  met: boolean;
  label: string;
  failed?: boolean;
}) {
  const tone = met ? "success" : failed ? "error" : "muted";
  return (
    <View
      className="flex-row items-center gap-1.5"
      accessible
      accessibilityLabel={`${label}${met ? ", done" : ", not yet"}`}
    >
      <AnimatedView key={met ? "met" : "unmet"} entering={FadeIn.duration(160)}>
        <Icon
          name={
            met
              ? "checkmark-circle"
              : failed
                ? "alert-circle"
                : "ellipse-outline"
          }
          size={15}
          color={tone}
        />
      </AnimatedView>
      <Text variant="caption" tone={tone}>
        {label}
      </Text>
    </View>
  );
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD = 6;
/** Matches the API's signup rule (MinLength(2) on name). */
export const MIN_NAME = 2;

/** Friendly message for a failed auth request; never echoes raw server text for network failures. */
export function authErrorMessage(err: unknown, fallback: string) {
  const message = err instanceof Error ? err.message : "";
  if (/Network request failed|Failed to fetch/i.test(message)) {
    return "Can't reach CookRoots right now. Check your connection and try again.";
  }
  if (/too many/i.test(message))
    return "Too many attempts. Please wait a few minutes and try again.";
  return fallback;
}
