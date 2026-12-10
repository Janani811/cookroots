import AsyncStorage from "@react-native-async-storage/async-storage";
import { useKeepAwake } from "expo-keep-awake";
import { router, useLocalSearchParams } from "expo-router";
import * as Speech from "expo-speech";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { FadeIn, FadeInLeft, FadeInRight, FadeOut, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { isNetworkError } from "@/components/StatusView";
import { AnimatedView } from "@/components/ui/animated";
import { Button } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Modal";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { api } from "@/lib/api";
import { DEFAULT_VOICE_SPEED, isVoiceSpeed, nextVoiceSpeed, voiceSpeed, type VoiceSpeed } from "@/lib/cook-voice";
import { cacheRecipe, readCachedRecipe } from "@/lib/recipe-cache";
import { cn } from "@/lib/cn";
import { detectTimer, ingredientsInStep } from "@/lib/cook-timers";
import { formatClock } from "@/lib/format";
import { haptics } from "@/lib/haptics";
import { useFocusedStatusBar } from "@/lib/hooks/use-status-bar";
import { TTS_LOCALES, type RecipeLanguageCode } from "@/lib/languages";
import { brand } from "@/lib/theme/tokens";
import type { RecipeDetail } from "@/lib/types";

const AUTO_READ_KEY = "cookroots_cook_auto_read";
const VOICE_SPEED_KEY = "cookroots_cook_voice_speed";


type Timer = { label: string; total: number; endsAt: number | null; remaining: number; step: number; done: boolean };

/** Round control on the dark cooking surface. */
function CookControl({
  icon,
  text,
  label,
  onPress,
  active,
  size = "md",
  disabled,
  caption,
}: {
  icon?: IconName;
  /** Short text shown in place of an icon (e.g. "1×"). */
  text?: string;
  label: string;
  onPress: () => void;
  active?: boolean;
  size?: "md" | "lg";
  disabled?: boolean;
  /** Short visible label under the button. */
  caption?: string;
}) {
  const box = size === "lg" ? "h-[72px] w-[72px]" : "h-14 w-14";
  const button = (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      scaleTo={0.9}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active, disabled: !!disabled }}
      className={cn("items-center justify-center rounded-full", box, active ? "bg-saffron" : "bg-white/10", disabled && "opacity-40")}
    >
      {text ? (
        <Text
          variant="raw"
          tone="none"
          numberOfLines={1}
          // Has to fit inside the round button at any system text size.
          maxFontSizeMultiplier={1.15}
          className={cn("font-sans-bold text-[15px] leading-[19px]", active ? "text-forest-night" : "text-cream")}
        >
          {text}
        </Text>
      ) : icon ? (
        <Icon name={icon} size={size === "lg" ? 30 : 22} color={active ? brand.forestNight : brand.cream} />
      ) : null}
    </PressableScale>
  );
  if (!caption) return button;
  return (
    <View className="items-center gap-1.5">
      {button}
      <Text
        variant="caption"
        tone="none"
        importantForAccessibility="no"
        accessibilityElementsHidden
        numberOfLines={1}
        // Four captions share one row under the buttons.
        maxFontSizeMultiplier={1.3}
        className={cn("font-sans-semibold", active ? "text-saffron" : "text-cream/60")}
      >
        {caption}
      </Text>
    </View>
  );
}

export default function CookModeScreen() {
  useKeepAwake();
  useFocusedStatusBar("light");
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [recipe, setRecipe] = useState<RecipeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<"network" | "notFound" | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [finished, setFinished] = useState(false);
  const [autoRead, setAutoRead] = useState(false);
  const [voiceSpeedId, setVoiceSpeedId] = useState<VoiceSpeed>(DEFAULT_VOICE_SPEED);
  const [voicePrefsLoaded, setVoicePrefsLoaded] = useState(false);
  // Auto-read and reading speed are remembered between cooking sessions.
  useEffect(() => {
    AsyncStorage.multiGet([AUTO_READ_KEY, VOICE_SPEED_KEY])
      .then(([[, auto], [, speed]]) => {
        if (auto === "1") setAutoRead(true);
        if (isVoiceSpeed(speed)) setVoiceSpeedId(speed);
      })
      .catch(() => {})
      .finally(() => setVoicePrefsLoaded(true));
  }, []);
  const speed = voiceSpeed(voiceSpeedId);
  const [speaking, setSpeaking] = useState(false);
  const [ingredientsOpen, setIngredientsOpen] = useState(false);
  const [timer, setTimer] = useState<Timer | null>(null);
  const autoReadRef = useRef(autoRead);
  autoReadRef.current = autoRead;

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    api
      .getRecipe(id)
      .then((data) => {
        if (cancelled) return;
        setRecipe(data);
        cacheRecipe(data);
      })
      .catch(async (err) => {
        const network = isNetworkError(err);
        // No signal in the kitchen: cook from the copy saved when it was last opened.
        const cached = network ? await readCachedRecipe(id) : null;
        if (cancelled) return;
        if (cached) setRecipe(cached);
        else setLoadError(network ? "network" : "notFound");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  useEffect(() => {
    return () => {
      Speech.stop();
    };
  }, []);

  // Countdown: computed from an end time so it stays accurate if ticks are late.
  const running = !!timer?.endsAt && !timer.done;
  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      setTimer((t) => (t?.endsAt ? { ...t, remaining: Math.max(0, Math.round((t.endsAt - Date.now()) / 1000)) } : t));
    }, 500);
    return () => clearInterval(interval);
  }, [running]);

  // Ring once when it reaches zero (side effects kept out of the state updater).
  useEffect(() => {
    if (timer?.endsAt && timer.remaining === 0 && !timer.done) {
      haptics.success();
      Speech.speak("Timer done.", { rate: 0.95 });
      setTimer({ ...timer, endsAt: null, done: true });
    }
  }, [timer]);

  const steps = recipe?.steps ?? [];
  const ingredients = recipe?.ingredients ?? [];
  const current = steps[step];
  const stepTimer = useMemo(() => (current ? detectTimer(current.instructionText) : null), [current]);
  const stepIngredients = useMemo(
    () => (current ? ingredientsInStep(current.instructionText, ingredients) : []),
    [current, ingredients]
  );

  // With auto-read on, read the first step as soon as cooking starts.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (autoStarted.current || !voicePrefsLoaded || !current) return;
    autoStarted.current = true;
    if (autoRead) speakStep(current.instructionText);
    // Once per visit, when the recipe and saved settings are both ready.
  }, [voicePrefsLoaded, current]);

  function speakStep(text: string, rate: number = speed.rate) {
    if (!text) return;
    Speech.stop();
    const langCode = recipe?.language as RecipeLanguageCode | undefined;
    setSpeaking(true);
    Speech.speak(text, {
      language: langCode ? TTS_LOCALES[langCode] : undefined,
      rate,
      onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  }

  function goToStep(index: number) {
    haptics.select();
    setDirection(index > step ? 1 : -1);
    setStep(index);
    Speech.stop();
    if (autoReadRef.current) {
      const text = steps[index]?.instructionText;
      if (text) speakStep(text);
    }
  }

  function next() {
    if (step >= steps.length - 1) {
      Speech.stop();
      haptics.success();
      setFinished(true);
      return;
    }
    goToStep(step + 1);
  }

  function togglePlay() {
    if (speaking) {
      Speech.stop();
      setSpeaking(false);
      return;
    }
    if (current?.instructionText) speakStep(current.instructionText);
  }

  function toggleAutoRead() {
    haptics.select();
    const nextValue = !autoRead;
    setAutoRead(nextValue);
    AsyncStorage.setItem(AUTO_READ_KEY, nextValue ? "1" : "0").catch(() => {});
    if (nextValue && current?.instructionText && !speaking) speakStep(current.instructionText);
  }

  function cycleVoiceSpeed() {
    haptics.select();
    const next = nextVoiceSpeed(voiceSpeedId);
    setVoiceSpeedId(next.id);
    AsyncStorage.setItem(VOICE_SPEED_KEY, next.id).catch(() => {});
    // Hear the difference straight away.
    if (current?.instructionText) speakStep(current.instructionText, next.rate);
  }

  function startTimer(seconds: number, label: string) {
    haptics.impact();
    setTimer({ label, total: seconds, remaining: seconds, endsAt: Date.now() + seconds * 1000, step, done: false });
  }

  function toggleTimerPause() {
    setTimer((t) => {
      if (!t || t.done) return t;
      return t.endsAt ? { ...t, endsAt: null } : { ...t, endsAt: Date.now() + t.remaining * 1000 };
    });
  }

  function close() {
    Speech.stop();
    if (router.canGoBack()) router.back();
    else router.replace(`/recipes/${id}`);
  }

  const shell = (children: React.ReactNode) => (
    <View className="flex-1 bg-forest-night" style={{ paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 16) }}>
      {children}
    </View>
  );

  if (loadError || (!loading && !recipe)) {
    return shell(
      <View className="flex-1 items-center justify-center px-10">
        <Icon name={loadError === "network" ? "cloud-offline-outline" : "restaurant-outline"} size={40} color={brand.sage} />
        <Text variant="heading" tone="cream" className="mt-4 text-center">
          {loadError === "network" ? "Can't reach CookRoots" : "Recipe not found"}
        </Text>
        <Text variant="body" tone="none" className="mt-2 text-center text-cream/70">
          {loadError === "network" ? "Check your connection and try again." : "It may have been deleted or made private."}
        </Text>
        <View className="mt-6 flex-row gap-3">
          {loadError === "network" ? (
            <Button variant="inverse" icon="refresh" onPress={() => setReloadKey((k) => k + 1)}>
              Try again
            </Button>
          ) : null}
          <Button variant="glass" onPress={close}>
            Close
          </Button>
        </View>
      </View>
    );
  }

  if (loading || !recipe) {
    return shell(
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator color={brand.saffron} />
      </View>
    );
  }

  if (finished) {
    return shell(
      <View className="flex-1 items-center justify-center px-8">
        <AnimatedView entering={ZoomIn.springify().damping(12)} className="h-24 w-24 items-center justify-center rounded-full bg-saffron">
          <Icon name="checkmark" size={48} color={brand.forestNight} />
        </AnimatedView>
        <AnimatedView entering={FadeIn.delay(200)} className="items-center">
          <Text variant="overline" tone="none" className="mt-8 text-saffron">
            All steps done
          </Text>
          <Text variant="raw" tone="cream" className="mt-3 text-center font-serif text-[40px] leading-[46px]">
            Bon appétit.
          </Text>
          <Text variant="bodyLg" tone="none" className="mt-3 text-center text-cream/75">
            {`You cooked ${recipe.title}. Share how it turned out — a photo helps the next cook.`}
          </Text>
        </AnimatedView>
        <View className="mt-10 w-full gap-3">
          <Button variant="inverse" size="lg" fullWidth icon="camera-outline" onPress={close}>
            Back to recipe to share
          </Button>
          <Button
            variant="glass"
            size="lg"
            fullWidth
            onPress={() => {
              setFinished(false);
              setStep(0);
            }}
          >
            Start over
          </Button>
        </View>
      </View>
    );
  }

  if (steps.length === 0) {
    return shell(
      <View className="flex-1 items-center justify-center px-10">
        <Text variant="heading" tone="cream" className="text-center">
          This recipe has no steps yet.
        </Text>
        <Button variant="glass" className="mt-6" onPress={close}>
          Close
        </Button>
      </View>
    );
  }

  const progress = (step + 1) / steps.length;

  return shell(
    <>
      {/* Top bar */}
      <View className="flex-row items-center gap-3 px-4 pt-2">
        <CookControl icon="close" label="Exit cooking mode" onPress={close} />
        <View className="flex-1 items-center">
          <Text variant="overline" tone="none" className="text-cream/60">
            Cooking
          </Text>
          <Text variant="label" tone="cream" numberOfLines={1}>
            {recipe.title}
          </Text>
        </View>
        <CookControl icon="basket-outline" label="Show ingredients" onPress={() => setIngredientsOpen(true)} />
      </View>

      {/* Progress */}
      <View className="mt-5 flex-row gap-1 px-5" accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}>
        {steps.length <= 24 ? (
          steps.map((_, i) => (
            <Pressable
              key={i}
              onPress={() => goToStep(i)}
              hitSlop={{ top: 10, bottom: 10 }}
              accessibilityRole="button"
              accessibilityLabel={`Go to step ${i + 1}`}
              className={cn("h-1.5 flex-1 rounded-full", i <= step ? "bg-saffron" : "bg-white/15")}
            />
          ))
        ) : (
          <View className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
            <View className="h-full rounded-full bg-saffron" style={{ width: `${progress * 100}%` }} />
          </View>
        )}
      </View>

      {/* Step */}
      <ScrollView className="flex-1" contentContainerStyle={{ paddingHorizontal: 24, paddingVertical: 28, flexGrow: 1 }}>
        <AnimatedView
          key={step}
          entering={(direction === 1 ? FadeInRight : FadeInLeft).duration(320)}
          exiting={FadeOut.duration(120)}
        >
          <View className="flex-row items-baseline gap-2">
            <Text variant="raw" tone="none" className="font-serif-bold text-[76px] leading-[82px] text-saffron">
              {String(step + 1).padStart(2, "0")}
            </Text>
            <Text variant="label" tone="none" className="text-cream/50">
              {`of ${String(steps.length).padStart(2, "0")}`}
            </Text>
          </View>
          <Text
            variant="raw"
            tone="cream"
            accessibilityLiveRegion="polite"
            className="mt-4 font-sans-medium text-[24px] leading-[36px]"
            maxFontSizeMultiplier={1.4}
          >
            {current?.instructionText}
          </Text>

          {stepIngredients.length > 0 ? (
            <View className="mt-7">
              <Text variant="overline" tone="none" className="mb-3 text-cream/50">
                In this step
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {stepIngredients.map((ing, i) => (
                  <View key={`${ing.name}-${i}`} className="flex-row items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2">
                    <Text variant="label" tone="cream">
                      {ing.name}
                    </Text>
                    {ing.quantity ? (
                      <Text variant="caption" tone="none" className="text-saffron">
                        {ing.quantity}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {stepTimer && !(timer && !timer.done && timer.step === step) ? (
            <PressableScale
              onPress={() => startTimer(stepTimer.seconds, stepTimer.label)}
              accessibilityRole="button"
              accessibilityLabel={`Start a ${stepTimer.label} timer`}
              className="mt-7 flex-row items-center gap-3 self-start rounded-full border border-saffron/50 px-5 py-3"
            >
              <Icon name="timer-outline" size={20} color={brand.saffron} />
              <Text variant="label" tone="none" className="text-saffron">
                {`Start ${stepTimer.label} timer`}
              </Text>
            </PressableScale>
          ) : null}
        </AnimatedView>
      </ScrollView>

      {/* Running timer */}
      {timer ? (
        <AnimatedView entering={FadeIn} className="mx-5 mb-4 flex-row items-center gap-3 rounded-card bg-white/10 px-4 py-3">
          <Icon name={timer.done ? "alarm" : "timer-outline"} size={22} color={timer.done ? brand.saffron : brand.cream} />
          <View className="flex-1">
            <Text variant="raw" tone="none" className={cn("font-sans-bold text-[22px] leading-[26px]", timer.done ? "text-saffron" : "text-cream")}>
              {timer.done ? "Time's up!" : formatClock(timer.remaining)}
            </Text>
            <Text variant="caption" tone="none" className="text-cream/60">
              {`${timer.label} · step ${timer.step + 1}`}
            </Text>
          </View>
          {!timer.done ? (
            <Pressable onPress={toggleTimerPause} hitSlop={8} accessibilityRole="button" accessibilityLabel={timer.endsAt ? "Pause timer" : "Resume timer"} className="h-11 w-11 items-center justify-center rounded-full bg-white/10">
              <Icon name={timer.endsAt ? "pause" : "play"} size={18} color={brand.cream} />
            </Pressable>
          ) : null}
          <Pressable onPress={() => setTimer(null)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Dismiss timer" className="h-11 w-11 items-center justify-center rounded-full bg-white/10">
            <Icon name="close" size={18} color={brand.cream} />
          </Pressable>
        </AnimatedView>
      ) : null}

      {/* Voice controls: Read stays centred between the side groups */}
      <View className="flex-row items-end gap-5 px-5 pb-5">
        <View className="flex-1 flex-row items-end justify-end gap-4">
          <CookControl
            text={speed.short}
            label={`Reading speed: ${speed.label}. Tap to change.`}
            caption="Speed"
            onPress={cycleVoiceSpeed}
          />
          <CookControl
            icon="refresh"
            label="Replay step"
            caption="Replay"
            onPress={() => current && speakStep(current.instructionText)}
          />
        </View>
        <CookControl
          icon={speaking ? "stop" : "play"}
          label={speaking ? "Stop reading" : "Read step aloud"}
          caption={speaking ? "Stop" : "Read"}
          onPress={togglePlay}
          size="lg"
          active={speaking}
        />
        <View className="flex-1 flex-row items-end justify-start gap-4">
          <CookControl
            icon="audio-lines"
            label={autoRead ? "Auto-read on: each step is read when you reach it" : "Auto-read off"}
            caption="Auto-read"
            onPress={toggleAutoRead}
            active={autoRead}
          />
        </View>
      </View>

      {/* Step navigation */}
      <View className="flex-row gap-3 px-5">
        <PressableScale
          onPress={() => goToStep(Math.max(0, step - 1))}
          disabled={step === 0}
          accessibilityRole="button"
          accessibilityLabel="Previous step"
          className={cn("h-16 w-16 items-center justify-center rounded-full border border-white/20", step === 0 && "opacity-30")}
        >
          <Icon name="arrow-back" size={24} color={brand.cream} />
        </PressableScale>
        <PressableScale
          onPress={next}
          haptic
          accessibilityRole="button"
          accessibilityLabel={step >= steps.length - 1 ? "Finish cooking" : "Next step"}
          className="h-16 flex-1 flex-row items-center justify-center gap-2 rounded-full bg-cream"
        >
          <Text variant="raw" tone="none" className="font-sans-bold text-[17px] leading-[22px] text-forest">
            {step >= steps.length - 1 ? "Finish" : "Next step"}
          </Text>
          <Icon name={step >= steps.length - 1 ? "checkmark" : "arrow-forward"} size={22} color={brand.forest} />
        </PressableScale>
      </View>

      <Sheet visible={ingredientsOpen} onClose={() => setIngredientsOpen(false)} title="Ingredients" subtitle={`${ingredients.length} items`}>
        {ingredients.map((ing, i) => (
          <View key={`${ing.name}-${i}`} className={cn("flex-row items-center justify-between gap-4 py-3", i < ingredients.length - 1 && "border-b border-line")}>
            <Text variant="body" className="flex-1">
              {ing.name}
            </Text>
            <Text variant="label" tone="soft">
              {ing.quantity}
            </Text>
          </View>
        ))}
      </Sheet>
    </>
  );
}
