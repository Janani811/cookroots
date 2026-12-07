import { cssInterop } from "nativewind";
import type { ComponentProps, ComponentType, ReactNode, Ref } from "react";
import { Pressable, ScrollView, type StyleProp, type ViewStyle } from "react-native";
import Animated from "react-native-reanimated";

/**
 * Reanimated components that accept NativeWind `className`.
 *
 * NativeWind does not reliably apply `className` to Reanimated components
 * (with Reanimated 4 the classes were dropped entirely: no backgrounds, radii
 * or layout). So `className` is resolved by a tiny styled helper that NativeWind
 * handles like any other component, and the resulting style is passed to the
 * animated component ahead of its own (animated) styles. Import animated
 * components from this module rather than from reanimated directly.
 */

type ClassStyleProps = { style?: StyleProp<ViewStyle>; children: (style: StyleProp<ViewStyle>) => ReactNode };

function ClassStyleBase({ style, children }: ClassStyleProps) {
  return <>{children(style)}</>;
}
cssInterop(ClassStyleBase, { className: "style" });

const ClassStyle = ClassStyleBase as unknown as ComponentType<{
  className: string;
  children: (style: StyleProp<ViewStyle>) => ReactNode;
}>;

type WithClassName<C extends ComponentType<any>> = ComponentProps<C> & { className?: string };

function withClassName<C extends ComponentType<any>>(Component: C, name: string) {
  // React 19 passes `ref` as a regular prop, so it flows through `rest`.
  function Wrapped({ className, style, ...rest }: { className?: string; style?: unknown; [key: string]: unknown }) {
    const Comp = Component as ComponentType<any>;
    // Always render through ClassStyle so adding/removing classes never remounts the component.
    return <ClassStyle className={className ?? ""}>{(classStyle) => <Comp style={[classStyle, style]} {...rest} />}</ClassStyle>;
  }
  Wrapped.displayName = name;
  return Wrapped as unknown as ComponentType<WithClassName<C> & { ref?: Ref<unknown> }>;
}

const ReanimatedPressable = Animated.createAnimatedComponent(Pressable);

export const AnimatedView = withClassName(Animated.View, "AnimatedView");
export const AnimatedText = withClassName(Animated.Text, "AnimatedText");
export const AnimatedPressable = withClassName(ReanimatedPressable, "AnimatedPressable");
/** Not wrapped: it is used with an animated ref and `style`/`contentContainerStyle` only. */
export const AnimatedScrollView = Animated.createAnimatedComponent(ScrollView);
