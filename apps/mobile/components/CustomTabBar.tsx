import { Tabs } from "expo-router";
import Bookmark from "lucide-react-native/icons/bookmark";
import Compass from "lucide-react-native/icons/compass";
import House from "lucide-react-native/icons/house";
import Plus from "lucide-react-native/icons/plus";
import UserRound from "lucide-react-native/icons/user-round";
import { useEffect, type ComponentProps } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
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
  create: { Icon: Plus, label: "Create", a11y: "Create a recipe" },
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

/** Create's release: a near-critically damped spring — settles back with no visible bounce. */
const CREATE_RELEASE = { damping: 32, stiffness: 320, mass: 1 } as const;
const CREATE_SIZE = 48;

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

/** Regular + semibold labels stacked and cross-faded, so weight eases with colour. */
function TabLabel({ label, progress, colors }: { label: string; progress: SharedValue<number>; colors: NavPalette }) {
  const restLabel = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  const activeLabel = useAnimatedStyle(() => ({ opacity: progress.value }));
  return (
    // The semibold copy sits in the flow (it is the wider one), so nothing shifts.
    <View className="mt-[3px]">
      <AnimatedText
        numberOfLines={1}
        maxFontSizeMultiplier={1.25}
        className="font-sans-semibold text-[11.5px] leading-[14px]"
        style={[{ color: colors.activeLabel }, activeLabel]}
      >
        {label}
      </AnimatedText>
      <AnimatedText
        numberOfLines={1}
        maxFontSizeMultiplier={1.25}
        accessible={false}
        className="absolute inset-x-0 top-0 text-center font-sans text-[11.5px] leading-[14px]"
        style={[{ color: colors.inactiveLabel }, restLabel]}
      >
        {label}
      </AnimatedText>
    </View>
  );
}

/** Home / Explore / Saved / Profile: outline icon, sage capsule when active. */
function TabItem({ name, focused, colors, reduce, onPress, onLongPress }: TabItemProps) {
  const { Icon, label, a11y } = TABS[name];
  const { progress, pop, press, pressIn, pressOut } = useTabMotion(focused, reduce);

  const capsule = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.88, 1]) }],
  }));
  const group = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - press.value * 0.06 }],
  }));
  const icon = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(progress.value, [0, 1], [0, -1.5]) }, { scale: pop.value }],
  }));
  const restIcon = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  const activeIcon = useAnimatedStyle(() => ({ opacity: progress.value }));

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={pressIn}
      onPressOut={pressOut}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={a11y}
      className="min-h-[56px] min-w-[44px] flex-1 items-center justify-end pb-0.5"
    >
      <AnimatedView className="items-center" style={group}>
        <View className="h-[36px] w-[48px] items-center justify-center">
          <AnimatedView
            className="absolute inset-0 rounded-[14px]"
            style={[capsule, { backgroundColor: colors.capsule, borderColor: colors.capsuleEdge, borderWidth: StyleSheet.hairlineWidth }]}
          />
          <AnimatedView className="h-6 w-6" style={icon}>
            <AnimatedView className="absolute inset-0" style={restIcon}>
              <Icon size={ICON_SIZE} color={colors.inactiveIcon} strokeWidth={STROKE} />
            </AnimatedView>
            <AnimatedView className="absolute inset-0" style={activeIcon}>
              <Icon size={ICON_SIZE} color={colors.activeIcon} strokeWidth={STROKE + 0.15} />
            </AnimatedView>
          </AnimatedView>
        </View>
        <TabLabel label={label} progress={progress} colors={colors} />
      </AnimatedView>
    </Pressable>
  );
}

/**
 * Create: a forest circle raised a little above the bar, ringed in the bar's
 * own colour so it reads as part of the bar rather than a pasted-on FAB.
 * Create opens a screen (not a toggle menu), so the plus never rotates.
 * Press: quick scale-down, near-critically damped spring back, light haptic.
 * Active: the circle deepens a shade and the label turns semibold green.
 */
function CreateItem({ focused, colors, reduce, onPress, onLongPress }: TabItemProps) {
  const { label, a11y } = TABS.create;
  const progress = useSharedValue(focused ? 1 : 0);
  const press = useSharedValue(1);

  useEffect(() => {
    animateTo(progress, focused ? 1 : 0, focused ? MOTION.select : MOTION.deselect, reduce);
  }, [focused, reduce, progress]);

  const button = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [colors.createButton, colors.createButtonActive]),
    transform: [{ scale: press.value }],
  }));

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => {
        haptics.tap();
        press.value = reduce ? 0.92 : withTiming(0.92, MOTION.pressIn);
      }}
      onPressOut={() => {
        press.value = reduce ? 1 : withSpring(1, CREATE_RELEASE);
      }}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={a11y}
      className="min-h-[56px] min-w-[56px] flex-1 items-center justify-end pb-0.5"
    >
      <View className="items-center">
        {/* Tall enough so the full circle stays inside the bar's Android touch bounds. */}
        <View className="h-[48px] w-[64px] items-center">
          <AnimatedView
            className="absolute bottom-0 items-center justify-center rounded-full"
            style={[
              button,
              {
                width: CREATE_SIZE + 6,
                height: CREATE_SIZE + 6,
                borderWidth: 3,
                borderColor: colors.background,
                shadowColor: colors.createShadow,
                shadowOpacity: 0.22,
                shadowRadius: 8,
                shadowOffset: { width: 0, height: 3 },
                elevation: 5,
              },
            ]}
          >
            <Plus size={26} color={colors.createIcon} strokeWidth={2.2} />
          </AnimatedView>
        </View>
        <TabLabel label={label} progress={progress} colors={colors} />
      </View>
    </Pressable>
  );
}

/**
 * Editorial Active Capsule navigation: a docked warm bar, icon above label on
 * every tab, a soft sage capsule behind the selected icon, and a raised forest
 * Create button in the centre.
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
      className="flex-row px-1.5 pt-2"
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
            if (route.name !== "create") haptics.select(); // Create already ticked on press-in
            navigation.navigate(route.name);
          }
        }
        function onLongPress() {
          navigation.emit({ type: "tabLongPress", target: route.key });
        }

        const Item = route.name === "create" ? CreateItem : TabItem;
        return (
          <Item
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
