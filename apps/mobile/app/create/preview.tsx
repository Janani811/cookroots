import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Dialog } from "@/components/ui/Dialog";
import { CreateSteps } from "@/components/create/CreateSteps";
import { EditorSection, IngredientEditor, StepEditor, TagEditor } from "@/components/recipe-editor/EditorParts";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { PressableScale } from "@/components/ui/PressableScale";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StickyFooter } from "@/components/ui/StickyFooter";
import { Text } from "@/components/ui/Text";
import { api } from "@/lib/api";
import { useCreateRecipe } from "@/lib/create-recipe-context";
import { DIFFICULTY_LABEL } from "@/lib/format";
import { useToast } from "@/lib/toast-context";
import type { Difficulty } from "@/lib/types";

/** Step 2: review and correct what the AI produced (or build it by hand). */
export default function CreatePreviewScreen() {
  const { state, update, resetRecipeFields } = useCreateRecipe();
  const toast = useToast();
  const [improving, setImproving] = useState(false);
  const [polishingIdx, setPolishingIdx] = useState<number | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const language = state.language === "auto" ? undefined : state.language;
  const fromAI = state.inputMethod !== "manual";

  async function handleImprove() {
    setImproving(true);
    try {
      const result = await api.improveRecipe(
        JSON.stringify({
          title: state.title,
          description: state.description,
          difficulty: state.difficulty,
          tags: state.tags,
          ingredients: state.ingredients,
          steps: state.steps,
          cookingTimeMinutes: state.cookingTimeMinutes,
        }),
        language
      );
      update({
        title: result.improved.title,
        description: result.improved.description || "",
        ingredients: result.improved.ingredients,
        steps: result.improved.steps,
        difficulty: result.improved.difficulty || "medium",
        tags: result.improved.tags,
        cookingTimeMinutes: result.improved.cookingTimeMinutes ?? null,
      });
      toast.success("Recipe improved — have a look");
    } catch (err) {
      toast.fromError(err, "Couldn't improve the recipe. Please try again.");
    } finally {
      setImproving(false);
    }
  }

  async function handlePolish(idx: number) {
    const target = state.steps[idx];
    if (!target?.instructionText.trim()) return;
    setPolishingIdx(idx);
    try {
      const { text } = await api.polishStep(target.instructionText, language);
      update({ steps: state.steps.map((s, i) => (i === idx ? { ...s, instructionText: text } : s)) });
    } catch (err) {
      toast.fromError(err, "Couldn't polish that step");
    } finally {
      setPolishingIdx(null);
    }
  }

  function handleContinue() {
    if (!state.title.trim()) {
      setTitleError("Give your recipe a name.");
      toast.error("Your recipe needs a title");
      return;
    }
    if (state.ingredients.length === 0) {
      toast.error("Add at least one ingredient");
      return;
    }
    if (state.steps.length === 0) {
      toast.error("Add at least one step");
      return;
    }
    router.push("/create/details");
  }

  function confirmReset() {
    Dialog.confirm({
      title: "Start this recipe over?",
      message: "This clears the title, description, ingredients, tags and steps you've entered so far. This can't be undone.",
      confirmText: "Clear",
      destructive: true,
      onConfirm: () => resetRecipeFields(),
    });
  }

  return (
    <View className="flex-1 bg-background">
      <ScreenContainer>
        <CreateSteps current={2} />

        <Text variant="title" className="mt-7">
          {fromAI ? "Here's your recipe" : "Write your recipe"}
        </Text>
        <Text variant="body" tone="soft" className="mt-2">
          {fromAI
            ? "AI did the first draft. Read it through and fix anything it got wrong — you know this dish best."
            : "Add the essentials. You can polish individual steps with AI if you want a hand."}
        </Text>

        {fromAI ? (
          <PressableScale
            onPress={handleImprove}
            disabled={improving}
            accessibilityRole="button"
            accessibilityLabel="Improve the whole recipe with AI"
            className="mt-5 flex-row items-center gap-3.5 rounded-card bg-accent-soft p-4"
          >
            <View className="h-10 w-10 items-center justify-center rounded-full bg-accent">
              <Icon name="sparkles" size={18} color="onAccent" />
            </View>
            <View className="flex-1">
              <Text variant="label" tone="none" className="text-on-accent">
                {improving ? "Improving your recipe…" : "Improve with AI"}
              </Text>
              <Text variant="caption" tone="none" className="text-on-accent opacity-80">
                Clearer steps, consistent quantities, better tags.
              </Text>
            </View>
            <Icon name="arrow-forward" size={18} color="onAccent" />
          </PressableScale>
        ) : null}

        <EditorSection icon="document-text-outline" title="The basics" className="mt-6">
          <Input
            label="Title"
            placeholder="e.g. Grandma's coconut fish curry"
            value={state.title}
            onChangeText={(title) => {
              if (titleError) setTitleError(null);
              update({ title });
            }}
            error={titleError}
          />
          <Input
            className="mt-4"
            label="Description"
            placeholder="Where's it from? What makes it special?"
            value={state.description}
            onChangeText={(description) => update({ description })}
            multiline
          />
        </EditorSection>

        <EditorSection icon="options-outline" title="Details" className="mt-4">
          <Text variant="label" tone="soft" className="mb-2">
            Difficulty
          </Text>
          <SegmentedControl<Difficulty>
            value={state.difficulty}
            onChange={(difficulty) => update({ difficulty })}
            segments={(["easy", "medium", "hard"] as const).map((d) => ({ value: d, label: DIFFICULTY_LABEL[d] }))}
          />
          <Input
            className="mt-4"
            label="Total time (minutes)"
            icon="time-outline"
            keyboardType="number-pad"
            placeholder="e.g. 45"
            value={state.cookingTimeMinutes ? String(state.cookingTimeMinutes) : ""}
            onChangeText={(v) => {
              const n = parseInt(v.replace(/\D/g, ""), 10);
              update({ cookingTimeMinutes: Number.isFinite(n) && n > 0 ? n : null });
            }}
          />
          <Text variant="label" tone="soft" className="mb-2 mt-4">
            Tags
          </Text>
          <TagEditor tags={state.tags} onChange={(tags) => update({ tags })} />
        </EditorSection>

        <EditorSection icon="basket-outline" title="Ingredients" subtitle={`${state.ingredients.length} added`} className="mt-4">
          <IngredientEditor ingredients={state.ingredients} onChange={(ingredients) => update({ ingredients })} />
        </EditorSection>

        <EditorSection icon="list-outline" title="Method" subtitle={`${state.steps.length} steps`} className="mt-4">
          <StepEditor steps={state.steps} onChange={(steps) => update({ steps })} onPolish={handlePolish} polishingIndex={polishingIdx} />
        </EditorSection>

        <Button variant="ghost" icon="refresh" className="mt-6 self-center" onPress={confirmReset}>
          Clear and start over
        </Button>
      </ScreenContainer>

      <StickyFooter>
        <Button variant="outline" size="lg" onPress={() => router.back()} accessibilityLabel="Back to capture">
          Back
        </Button>
        <Button size="lg" className="flex-1" fullWidth iconRight="arrow-forward" onPress={handleContinue}>
          Review & publish
        </Button>
      </StickyFooter>
    </View>
  );
}
