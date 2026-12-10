import { useEffect, useRef, useState } from "react";
import { BackHandler, Modal, Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { haptics } from "@/lib/haptics";

/**
 * App-styled replacements for Android's Alert: a centred confirm dialog and a
 * bottom options menu. Call them from anywhere (`Dialog.confirm`, `Dialog.menu`);
 * <DialogHost /> in the root layout renders whichever is open.
 */

export type ConfirmOptions = {
  title: string;
  message?: string;
  confirmText: string;
  cancelText?: string;
  /** Red confirm button, for actions that delete or can't be undone. */
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel?: () => void;
};

export type MenuItem = {
  label: string;
  icon?: IconName;
  destructive?: boolean;
  onPress: () => void;
};

export type MenuOptions = {
  title?: string;
  subtitle?: string;
  items: MenuItem[];
};

type Open = { kind: "confirm"; options: ConfirmOptions } | { kind: "menu"; options: MenuOptions };

let show: ((dialog: Open) => void) | null = null;

export const Dialog = {
  /** Centred card: title, message, confirm button, Cancel below it. */
  confirm(options: ConfirmOptions) {
    show?.({ kind: "confirm", options });
  },
  /** Bottom sheet of actions (⋮ and long-press menus). Tap outside to close. */
  menu(options: MenuOptions) {
    if (options.items.length) show?.({ kind: "menu", options });
  },
};

const IN_MS = 200;
const OUT_MS = 160;

export function DialogHost() {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<Open | null>(null);
  const [busy, setBusy] = useState(false);
  const progress = useSharedValue(0);
  // What to run once the closing animation ends (e.g. the chosen menu action).
  const afterClose = useRef<(() => void) | null>(null);

  useEffect(() => {
    show = (dialog) => {
      afterClose.current = null;
      setBusy(false);
      setOpen(dialog);
    };
    return () => {
      show = null;
    };
  }, []);

  useEffect(() => {
    if (open) progress.value = withTiming(1, { duration: IN_MS, easing: Easing.out(Easing.cubic) });
  }, [open, progress]);

  function finishClose() {
    setOpen(null);
    const next = afterClose.current;
    afterClose.current = null;
    next?.();
  }

  function close(then?: () => void) {
    afterClose.current = then ?? null;
    progress.value = withTiming(0, { duration: OUT_MS, easing: Easing.in(Easing.quad) }, (done) => {
      if (done) runOnJS(finishClose)();
    });
  }

  function cancel() {
    if (busy) return;
    close(open?.kind === "confirm" ? open.options.onCancel : undefined);
  }

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      cancel();
      return true;
    });
    return () => sub.remove();
  });

  async function confirm(options: ConfirmOptions) {
    haptics.tap();
    const result = options.onConfirm();
    if (result instanceof Promise) {
      // Keep the dialog up with a spinner while the action runs.
      setBusy(true);
      try {
        await result;
      } finally {
        setBusy(false);
      }
    }
    close();
  }

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.94 + progress.value * 0.06 }],
  }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * 320 }],
  }));

  if (!open) return null;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={cancel}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.5)" }, backdropStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={cancel} accessibilityRole="button" accessibilityLabel="Close" />
      </Animated.View>

      {open.kind === "confirm" ? (
        <View pointerEvents="box-none" className="flex-1 items-center justify-center px-6">
          <Animated.View
            accessibilityViewIsModal
            accessibilityRole="alert"
            className="w-full max-w-[380px] rounded-3xl bg-elevated px-6 pb-5 pt-6"
            style={cardStyle}
          >
            <Text variant="heading">{open.options.title}</Text>
            {open.options.message ? (
              <Text variant="body" tone="soft" className="mt-2">
                {open.options.message}
              </Text>
            ) : null}
            <View className="mt-6 gap-2.5">
              <DialogButton
                label={open.options.confirmText}
                tone={open.options.destructive ? "danger" : "primary"}
                busy={busy}
                onPress={() => confirm(open.options)}
              />
              <DialogButton label={open.options.cancelText ?? "Cancel"} tone="plain" disabled={busy} onPress={cancel} />
            </View>
          </Animated.View>
        </View>
      ) : (
        <View pointerEvents="box-none" className="flex-1 justify-end">
          <Animated.View
            accessibilityViewIsModal
            className="rounded-t-[28px] bg-elevated px-3 pt-2.5"
            style={[{ paddingBottom: Math.max(insets.bottom, 12) + 6 }, sheetStyle]}
          >
            <View className="items-center pb-2">
              <View className="h-1 w-10 rounded-full bg-line-strong" />
            </View>
            {open.options.title ? (
              <View className="px-3 pb-2 pt-1">
                <Text variant="subheading" numberOfLines={2}>
                  {open.options.title}
                </Text>
                {open.options.subtitle ? (
                  <Text variant="caption" tone="muted" className="mt-0.5">
                    {open.options.subtitle}
                  </Text>
                ) : null}
              </View>
            ) : null}
            {open.options.items.map((item) => (
              <Pressable
                key={item.label}
                onPress={() => {
                  haptics.select();
                  close(item.onPress);
                }}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                className="min-h-[52px] flex-row items-center gap-3.5 rounded-2xl px-3 active:bg-sunken"
              >
                {item.icon ? (
                  <View className={cn("h-9 w-9 items-center justify-center rounded-xl", item.destructive ? "bg-error-soft" : "bg-sunken")}>
                    <Icon name={item.icon} size={18} color={item.destructive ? "error" : "ink"} />
                  </View>
                ) : null}
                <Text variant="label" className={cn("flex-1 text-[15px]", item.destructive && "text-error")}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </Animated.View>
        </View>
      )}
    </Modal>
  );
}

function DialogButton({
  label,
  tone,
  onPress,
  busy,
  disabled,
}: {
  label: string;
  tone: "primary" | "danger" | "plain";
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy || disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: !!busy, disabled: !!(busy || disabled) }}
      className={cn(
        "min-h-[50px] items-center justify-center rounded-full px-5 active:opacity-85",
        tone === "primary" && "bg-primary",
        tone === "danger" && "bg-error",
        tone === "plain" && "bg-sunken",
        disabled && "opacity-50"
      )}
    >
      <Text
        variant="label"
        tone="none"
        className={cn(
          "text-[15px]",
          tone === "primary" && "text-on-primary",
          tone === "danger" && "text-white",
          tone === "plain" && "text-ink"
        )}
      >
        {busy ? "Please wait…" : label}
      </Text>
    </Pressable>
  );
}
