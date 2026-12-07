import { Tabs } from "expo-router";
import Bookmark from "lucide-react-native/icons/bookmark";
import Compass from "lucide-react-native/icons/compass";
import House from "lucide-react-native/icons/house";
import NotebookPen from "lucide-react-native/icons/notebook-pen";
import UserRound from "lucide-react-native/icons/user-round";
import { useEffect, type ComponentProps } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AnimatedText, AnimatedView } from "@/components/ui/animated";
import { haptics } from "@/lib/haptics";
import { useTheme } from "@/lib/theme-context";
import { navPalettes, type NavPalette } from "@/lib/theme/tokens";

type TabBarProps = NonNullable<ComponentProps<typeof Tabs>["tabBar"]> extends (props: infer P) => any ? P : never;
type LucideIcon = typeof House;

/** One icon family (Lucide), one stroke, one size. */
const TABS: Record<string, { Icon: LucideIcon; label: string; a11y: string }> = {
  index: { Icon: House, label: "Home", a11y: "Home" },
  browse: { Icon: Compass, label: "Explore", a11y: "Explore recipes" },
  create: { Icon: NotebookPen, label: "Create", a11y: "Create a recipe" },
  saved: { Icon: Bookmark, label: "Saved", a11y: "Saved recipes" },
  profile: { Icon: UserRound, label: "Profile", a11y: "Your profile" },
};

const ICON_SIZE = 24;
const STROKE = 1.85;

/** Motion targets from the brief: 200ms state change, 120ms press, 180ms release. */
const MOTION = {
  select: { duration: 200, easing: Easing.out(Easing.cubic) },
  deselect: { duration: 180, easing: Easing.out(Easing.quad) },
  pressIn: { duration: 120, easing: Easing.out(Easing.quad) },
  pressOut: { duration: 180, easing: Easing.out(Easing.cubic) },
} as const;

/** Sets a shared value with a timing animation, or instantly under reduced motion. */
function animateTo(value: SharedValue<number>, to: number, config: (typeof MOTION)[keyof typeof MOTION], reduce: boolean) {
  value.value = reduce ? to : withTiming(to, config);
}

/**
 * Selection + press state for one tab. `progress` (0→1) drives the capsule,
 * icon colour and label colour; `pop` gives the one-off 0.92→1 settle when a
 * tab becomes active; `press` is the touch-down scale.
 */
function useTabMotion(focused: boolean, reduce: boolean) {
  const progress = useSharedValue(focused ? 1 : 0);
  const pop = useSharedValue(1);
  const press = useSharedValue(0);

  useEffect(() => {
    if (focused) {
      animateTo(progress, 1, MOTION.select, reduce);
      if (!reduce) {
        pop.value = 0.92;
        pop.value = withTiming(1, MOTION.select);
      }
    } else {
      animateTo(progress, 0, MOTION.deselect, reduce);
      pop.value = 1;
    }
  }, [focused, reduce, progress, pop]);

  return {
    progress,
    pop,
    press,
    pressIn: () => animateTo(press, 1, MOTION.pressIn, reduce),
    pressOut: () => animateTo(press, 0, MOTION.pressOut, reduce),
  };
}

type TabItemProps = {
  name: string;
  focused: boolean;
  colors: NavPalette;
  reduce: boolean;
  onPress: () => void;
  onLongPress: () => void;
};

function TabItem({ name, focused, colors, reduce, onPress, onLongPress }: TabItemProps) {
  const { Icon, label, a11y } = TABS[name];
  const isCreate = name === "create";
  const { progress, pop, press, pressIn, pressOut } = useTabMotion(focused, reduce);

  // Create's resting icon carries a quiet terracotta accent; active it matches the others.
  const restColor = isCreate ? colors.createAccent : colors.inactiveIcon;

  const capsule = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.88, 1]) }],
  }));
  const group = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - press.value * 0.06 }],
  }));
  const icon = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [0, -1.5]) },
      { scale: pop.value },
      // NotebookPen tilts a touch while pressed, like lifting a pen.
      { rotate: isCreate ? `${press.value * -8}deg` : "0deg" },
    ],
  }));
  const restIcon = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  const activeIcon = useAnimatedStyle(() => ({ opacity: progress.value }));
  // Two stacked labels (regular/grey and semibold/green) cross-fade, so the
  // weight changes as smoothly as the colour, exactly like the icons.
  const restLabel = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  const activeLabel = useAnimatedStyle(() => ({ opacity: progress.value }));

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={pressIn}
      onPressOut={pressOut}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={a11y}
      className="min-h-[52px] min-w-[44px] flex-1 items-center justify-center"
    >
      <AnimatedView className="items-center" style={group}>
        <View className="h-[36px] w-[48px] items-center justify-center">
          <AnimatedView
            className="absolute inset-0 rounded-[14px]"
            style={[capsule, { backgroundColor: colors.capsule, borderColor: colors.capsuleEdge, borderWidth: StyleSheet.hairlineWidth }]}
          />
          <AnimatedView className="h-6 w-6" style={icon}>
            <AnimatedView className="absolute inset-0" style={restIcon}>
              <Icon size={ICON_SIZE} color={restColor} strokeWidth={STROKE} />
            </AnimatedView>
            <AnimatedView className="absolute inset-0" style={activeIcon}>
              <Icon size={ICON_SIZE} color={colors.activeIcon} strokeWidth={STROKE + 0.15} />
            </AnimatedView>
          </AnimatedView>
        </View>
        {/* The semibold copy sits in the flow (it is the wider one), so nothing shifts. */}
        <View className="mt-[3px]">
          <AnimatedText
            numberOfLines={1}
            allowFontScaling={false}
            className="font-sans-semibold text-[11.5px] leading-[14px]"
            style={[{ color: colors.activeLabel }, activeLabel]}
          >
            {label}
          </AnimatedText>
          <AnimatedText
            numberOfLines={1}
            allowFontScaling={false}
            accessible={false}
            className="absolute inset-x-0 top-0 text-center font-sans text-[11.5px] leading-[14px]"
            style={[{ color: colors.inactiveLabel }, restLabel]}
          >
            {label}
          </AnimatedText>
        </View>
      </AnimatedView>
    </Pressable>
  );
}

/**
 * Editorial Active Capsule navigation: a docked warm bar, icon above label on
 * every tab, and a soft sage capsule behind the selected icon only.
 * Selection comes from the navigator state, so programmatic navigation and
 * returning from nested screens always light the right tab.
 */
export function CustomTabBar({ state, navigation }: TabBarProps) {
  const { theme } = useTheme();
  const colors = navPalettes[theme];
  const reduce = useReducedMotion();
  const insets = useSafeAreaInsets();

  return (
    <View
      accessibilityRole="tablist"
      className="flex-row px-1.5 pt-1.5"
      style={{
        backgroundColor: colors.background,
        borderTopColor: colors.border,
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingBottom: Math.max(insets.bottom, 6),
      }}
    >
      {state.routes.map((route, index) => {
        if (!TABS[route.name]) return null;
        const focused = state.index === index;

        function onPress() {
          const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) {
            haptics.select();
            navigation.navigate(route.name);
          }
        }
        function onLongPress() {
          navigation.emit({ type: "tabLongPress", target: route.key });
        }

        return (
          <TabItem
            key={route.key}
            name={route.name}
            focused={focused}
            colors={colors}
            reduce={reduce}
            onPress={onPress}
            onLongPress={onLongPress}
          />
        );
      })}
    </View>
  );
}
