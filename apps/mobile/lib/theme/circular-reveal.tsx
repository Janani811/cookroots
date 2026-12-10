import { useCallback, useRef, useState, type RefObject } from "react";
import { Image, NativeModules, StyleSheet, TurboModuleRegistry, View } from "react-native";
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

type ViewShot = typeof import("react-native-view-shot");

/**
 * react-native-view-shot is a native module. Builds made before it was added
 * don't have it, and an over-the-air update can still reach them, so load it
 * only when the native side exists (its import throws otherwise).
 */
let viewShot: ViewShot | null | undefined;
function loadViewShot(): ViewShot | null {
  if (viewShot !== undefined) return viewShot;
  try {
    const linked = TurboModuleRegistry.get("RNViewShot") ?? NativeModules.RNViewShot;
    viewShot = linked ? (require("react-native-view-shot") as ViewShot) : null;
  } catch {
    viewShot = null;
  }
  return viewShot;
}

export function canCircularReveal() {
  return loadViewShot() !== null;
}

let revealing = false;
/**
 * True while a reveal is running. Controls that animate on theme change (the
 * appearance pill) should jump instead, or the snapshot freezes them mid-move.
 */
export function isRevealing() {
  return revealing;
}

export type RevealOrigin = { x: number; y: number };

const REVEAL_MS = 380;
/** Don't hold the switch up if a snapshot is slow to decode. */
const IMAGE_LOAD_TIMEOUT_MS = 150;
const CAPTURE = { format: "jpg", quality: 0.85, result: "tmpfile" } as const;

function nextFrames(count: number) {
  return new Promise<void>((resolve) => {
    const step = (left: number) => (left <= 0 ? resolve() : requestAnimationFrame(() => step(left - 1)));
    step(count);
  });
}

/**
 * Circular theme reveal.
 *
 * 1. Snapshot the app in the old theme and lay it over everything.
 * 2. Switch the theme underneath and snapshot the app again.
 * 3. Grow a circle from the tap point that shows the new snapshot.
 * 4. Remove both snapshots, leaving the live app in the new theme.
 */
export function useCircularReveal(contentRef: RefObject<View | null>) {
  const [cover, setCover] = useState<string | null>(null);
  const [incoming, setIncoming] = useState<string | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const origin = useSharedValue({ x: 0, y: 0 });
  const radius = useSharedValue(0);
  const loaded = useRef<{ cover?: () => void; incoming?: () => void }>({});

  const waitForLoad = (key: "cover" | "incoming") =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, IMAGE_LOAD_TIMEOUT_MS);
      loaded.current[key] = () => {
        clearTimeout(timer);
        resolve();
      };
    });

  const run = useCallback(
    async (at: RevealOrigin, switchTheme: () => void): Promise<void> => {
      const shot = loadViewShot();
      const target = contentRef.current;
      if (!shot || !target || !size.width) {
        switchTheme();
        return;
      }

      let switched = false;
      const uris: string[] = [];
      revealing = true;
      try {
        const before = await shot.captureRef(target, CAPTURE);
        uris.push(before);
        const coverLoaded = waitForLoad("cover");
        setCover(before);
        await coverLoaded;

        switchTheme();
        switched = true;
        await nextFrames(2);

        const after = await shot.captureRef(target, CAPTURE);
        uris.push(after);
        radius.value = 0;
        origin.value = at;
        const incomingLoaded = waitForLoad("incoming");
        setIncoming(after);
        await incomingLoaded;

        // Far enough to reach the furthest corner from the tap.
        const maxRadius = Math.hypot(Math.max(at.x, size.width - at.x), Math.max(at.y, size.height - at.y));
        await new Promise<void>((resolve) => {
          radius.value = withTiming(maxRadius, { duration: REVEAL_MS, easing: Easing.out(Easing.cubic) }, () => {
            runOnJS(resolve)();
          });
        });
      } catch {
        if (!switched) switchTheme();
      } finally {
        revealing = false;
        setCover(null);
        setIncoming(null);
        loaded.current = {};
        uris.forEach((uri) => shot.releaseCapture(uri));
      }
    },
    [contentRef, size.width, size.height, origin, radius]
  );

  const circleStyle = useAnimatedStyle(() => {
    const r = radius.value;
    return {
      left: origin.value.x - r,
      top: origin.value.y - r,
      width: r * 2,
      height: r * 2,
      borderRadius: r,
    };
  });

  // Keeps the snapshot still while the circle that clips it moves and grows.
  const counterStyle = useAnimatedStyle(() => ({
    left: radius.value - origin.value.x,
    top: radius.value - origin.value.y,
  }));

  const overlay =
    cover || incoming ? (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {cover ? (
          <Image
            source={{ uri: cover }}
            fadeDuration={0}
            onLoad={() => loaded.current.cover?.()}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        {incoming ? (
          <Animated.View style={[{ position: "absolute", overflow: "hidden" }, circleStyle]}>
            <Animated.Image
              source={{ uri: incoming }}
              fadeDuration={0}
              onLoad={() => loaded.current.incoming?.()}
              style={[{ position: "absolute", width: size.width, height: size.height }, counterStyle]}
            />
          </Animated.View>
        ) : null}
      </View>
    ) : null;

  return { run, overlay, onLayout: setSize };
}
