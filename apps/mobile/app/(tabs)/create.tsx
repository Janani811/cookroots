import { router, useIsFocused } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { FadeIn, FadeInDown } from "react-native-reanimated";
import { AuthGate } from "@/components/AuthGate";
import { CreateSteps } from "@/components/create/CreateSteps";
import { AnimatedView } from "@/components/ui/animated";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { PressableScale } from "@/components/ui/PressableScale";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { StickyFooter } from "@/components/ui/StickyFooter";
import { Text } from "@/components/ui/Text";
import { VerifyEmailBanner } from "@/components/VerifyEmailBanner";
import { VoiceRecorder } from "@/components/VoiceRecorder";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";
import { useCreateRecipe, type CreateRecipeState } from "@/lib/create-recipe-context";
import { RECIPE_LANGUAGES } from "@/lib/languages";
import { useColors } from "@/lib/theme-context";
import { useToast } from "@/lib/toast-context";

const METHODS: { value: CreateRecipeState["inputMethod"]; icon: IconName; title: string; caption: string }[] = [
  { value: "text", icon: "create-outline", title: "Write", caption: "Type or paste notes" },
  { value: "voice", icon: "mic-outline", title: "Record", caption: "Say it out loud" },
  { value: "manual", icon: "list-outline", title: "Manual", caption: "Fill each field" },
];

const LANGUAGES = [{ code: "auto", label: "Auto-detect" }, ...Object.values(RECIPE_LANGUAGES).map((l) => ({ code: l.code, label: l.nativeName }))];

const PROGRESS = ["Reading your notes", "Finding the ingredients", "Writing clear steps", "Estimating timing"];

/** Rotating status line while the AI works. */
function StructuringProgress() {
  const colors = useColors();
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % PROGRESS.length), 1600);
    return () => clearInterval(t);
  }, []);
  return (
    <View className="flex-1 flex-row items-center gap-4 rounded-card bg-forest px-5 py-3.5" accessibilityLiveRegion="polite">
      <ActivityIndicator color={colors.accent} />
      <View className="flex-1">
        <AnimatedView key={i} entering={FadeIn.duration(300)}>
          <Text variant="label" tone="cream">{`${PROGRESS[i]}…`}</Text>
        </AnimatedView>
        <Text variant="caption" tone="none" className="mt-0.5 text-cream/70">
          This usually takes a few seconds.
        </Text>
      </View>
    </View>
  );
}

export default function CreateInputScreen() {
  // Entrance animations only when the screen is visible as it mounts. Content that
  // mounts behind another screen (e.g. right after signing in) can otherwise stay
  // stuck invisible on Android.
  const focused = useIsFocused();
  const { state, update, resetRecipeFields } = useCreateRecipe();
  const { user, loading: authLoading } = useAuth();
  const colors = useColors();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleStructure() {
    if (!state.recipeText.trim()) {
      setError(state.inputMethod === "voice" ? "Record or type something first." : "Add your recipe notes first.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const result = await api.structureRecipe(state.recipeText, state.language);
      update({
        title: result.title || "",
        description: result.description || "",
        difficulty: result.difficulty || "medium",
        tags: result.tags || [],
        ingredients: result.ingredients || [],
        steps: result.steps || [],
        cookingTimeMinutes: result.cookingTimeMinutes || null,
      });
      router.push("/create/preview");
    } catch (err) {
      toast.fromError(err, "Couldn't shape your recipe. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  /** Skip AI structuring entirely — go straight to the same preview screen, blank, for manual entry. */
  function handleManualEntry() {
    resetRecipeFields();
    router.push("/create/preview");
  }

  if (authLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!user) {
    return (
      <AuthGate
        icon="book-outline"
        title="Give your recipes a home."
        description="Sign in to share family recipes, kitchen experiments and the dishes you grew up with."
        perks={[
          { icon: "mic-outline", text: "Say a recipe out loud — we'll write it down" },
          { icon: "sparkles-outline", text: "Turn messy notes into clean, structured steps" },
          { icon: "people-outline", text: "Share it with cooks around the world" },
        ]}
      />
    );
  }

  const charCount = state.recipeText.trim().length;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 bg-background">
      <ScreenContainer topInset tabBar avoidKeyboard={false}>
        <CreateSteps current={1} />

        <AnimatedView entering={focused ? FadeInDown.duration(450) : undefined}>
          <Text variant="overline" tone="secondary" className="mt-8">
            New recipe
          </Text>
          <Text variant="display" className="mt-2">
            Every recipe starts somewhere.
          </Text>
          <Text variant="body" tone="soft" className="mt-3">
            Write it the way you'd tell a friend — half-remembered quantities and all. We'll shape it into a recipe you can
            review before anyone sees it.
          </Text>
        </AnimatedView>

        <VerifyEmailBanner className="mt-5" />

        {/* Method */}
        <View className="mt-7 flex-row gap-3" accessibilityRole="radiogroup">
          {METHODS.map((m) => {
            const active = state.inputMethod === m.value;
            return (
              <PressableScale
                key={m.value}
                onPress={() => {
                  setError(null);
                  update({ inputMethod: m.value });
                }}
                haptic
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                accessibilityLabel={`${m.title}: ${m.caption}`}
                className={cn("flex-1 rounded-card border-2 p-3.5", active ? "border-primary bg-primary-soft" : "border-transparent bg-surface")}
              >
                <View className={cn("h-10 w-10 items-center justify-center rounded-full", active ? "bg-primary" : "bg-sunken")}>
                  <Icon name={m.icon} size={20} color={active ? colors.onPrimary : colors.ink} />
                </View>
                <Text variant="subheading" className="mt-3">
                  {m.title}
                </Text>
                <Text variant="caption" tone="muted" className="mt-0.5">
                  {m.caption}
                </Text>
              </PressableScale>
            );
          })}
        </View>

        {state.inputMethod === "manual" ? (
          <AnimatedView entering={focused ? FadeIn.duration(250) : undefined} className="mt-6">
            <View className="rounded-card bg-surface p-5">
              <Icon name="list-outline" size={22} color="primary" />
              <Text variant="heading" className="mt-3">
                Build it field by field
              </Text>
              <Text variant="body" tone="soft" className="mt-2">
                You'll add the title, ingredients and steps yourself on the next screen. No AI involved — though you can ask
                it to polish individual steps later if you like.
              </Text>
            </View>
          </AnimatedView>
        ) : (
          <AnimatedView entering={focused ? FadeIn.duration(250) : undefined}>
            <Text variant="overline" tone="muted" className="mt-8">
              Language
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-5 mt-3"
              contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
            >
              {LANGUAGES.map((lang) => (
                <Chip
                  key={lang.code}
                  size="sm"
                  label={lang.label}
                  icon={lang.code === "auto" ? "sparkles-outline" : undefined}
                  active={state.language === lang.code}
                  onPress={() => update({ language: lang.code })}
                />
              ))}
            </ScrollView>

            {state.inputMethod === "voice" ? (
              <View className="mt-6">
                <VoiceRecorder
                  language={state.language === "auto" ? undefined : state.language}
                  onTranscribed={(text) => {
                    setError(null);
                    update({ recipeText: state.recipeText ? `${state.recipeText}\n${text}` : text });
                  }}
                />
              </View>
            ) : null}

            <Input
              className="mt-6"
              label={state.inputMethod === "voice" ? "Transcript" : "Your recipe"}
              placeholder={
                state.inputMethod === "voice"
                  ? "Your words appear here after recording. Edit anything that came out wrong."
                  : "e.g. Amma's rasam — soak tamarind the size of a lemon, boil with tomato, a spoon of rasam powder… temper with mustard, curry leaves, a pinch of hing. Finish with coriander."
              }
              value={state.recipeText}
              onChangeText={(text) => {
                if (error) setError(null);
                update({ recipeText: text });
              }}
              multiline
              boxClassName="min-h-[200px]"
              error={error}
              hint={charCount > 0 ? `${charCount} characters · messy is fine` : "Quantities, times and order can be rough — we'll tidy them."}
            />

            <View className="mt-5 flex-row items-start gap-2.5 px-1">
              <Icon name="shield-checkmark-outline" size={16} color="muted" />
              <Text variant="caption" tone="muted" className="flex-1">
                Nothing is published yet. You'll review and edit every ingredient and step on the next screen.
              </Text>
            </View>
          </AnimatedView>
        )}
      </ScreenContainer>

      <StickyFooter tabBar>
        {state.inputMethod === "manual" ? (
          <Button size="lg" fullWidth iconRight="arrow-forward" onPress={handleManualEntry}>
            Continue
          </Button>
        ) : loading ? (
          <StructuringProgress />
        ) : (
          <Button size="lg" fullWidth icon="sparkles" onPress={handleStructure}>
            Shape it with AI
          </Button>
        )}
      </StickyFooter>
    </KeyboardAvoidingView>
  );
}
