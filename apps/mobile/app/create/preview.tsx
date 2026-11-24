import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Input } from "@/components/ui/Input";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { api } from "@/lib/api";
import { useCreateRecipe } from "@/lib/create-recipe-context";

const DIFFICULTIES = ["easy", "medium", "hard"] as const;

const fieldClass =
  "rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2 py-1.5 text-sm text-neutral-900 dark:text-neutral-100";

export default function CreatePreviewScreen() {
  const { state, update, resetRecipeFields } = useCreateRecipe();
  const [loading, setLoading] = useState(false);
  const [newIngredientQty, setNewIngredientQty] = useState("");
  const [newIngredientName, setNewIngredientName] = useState("");
  const [newStepText, setNewStepText] = useState("");

  async function handleImprove() {
    setLoading(true);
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
        state.language === "auto" ? undefined : state.language
      );
      update({
        title: result.improved.title,
        description: result.improved.description || "",
        ingredients: result.improved.ingredients,
        steps: result.improved.steps,
        difficulty: result.improved.difficulty || "medium",
        tags: result.improved.tags,
        cookingTimeMinutes: result.improved.cookingTimeMinutes,
      });
      alert("Recipe improved successfully!");
    } catch {
      alert("Failed to improve recipe. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function updateIngredient(index: number, field: "name" | "quantity", value: string) {
    update({
      ingredients: state.ingredients.map((ing, i) => (i === index ? { ...ing, [field]: value } : ing)),
    });
  }

  function removeIngredient(index: number) {
    update({ ingredients: state.ingredients.filter((_, i) => i !== index) });
  }

  function addIngredient() {
    if (!newIngredientName.trim()) return;
    update({
      ingredients: [
        ...state.ingredients,
        { name: newIngredientName.trim(), quantity: newIngredientQty.trim() },
      ],
    });
    setNewIngredientQty("");
    setNewIngredientName("");
  }

  function updateStep(index: number, value: string) {
    update({
      steps: state.steps.map((s, i) => (i === index ? { ...s, instructionText: value } : s)),
    });
  }

  function removeStep(index: number) {
    update({
      steps: state.steps.filter((_, i) => i !== index).map((s, i) => ({ ...s, stepNumber: i + 1 })),
    });
  }

  function addStep() {
    if (!newStepText.trim()) return;
    update({
      steps: [...state.steps, { stepNumber: state.steps.length + 1, instructionText: newStepText.trim() }],
    });
    setNewStepText("");
  }

  function confirmReset() {
    Alert.alert(
      "Reset this recipe?",
      "This clears the title, description, ingredients, tags, and steps you've entered so far. This can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Reset", style: "destructive", onPress: () => resetRecipeFields() },
      ]
    );
  }

  return (
    <ScreenContainer>
      <Text className="text-2xl font-bold text-neutral-900 dark:text-neutral-50">Preview</Text>
      <Text className="mt-1 text-neutral-600 dark:text-neutral-400">
        {state.inputMethod === "manual"
          ? "Fill in your recipe details below, then continue when you're ready."
          : "Check and edit your recipe details before saving."}
      </Text>

      <View className="mt-6 gap-4">
        <Input label="Title" value={state.title} onChangeText={(text) => update({ title: text })} />
        <Input
          label="Description"
          value={state.description}
          onChangeText={(text) => update({ description: text })}
          multiline
        />
      </View>

      <Text className="mt-4 text-sm font-medium text-neutral-700 dark:text-neutral-300">Difficulty</Text>
      <View className="mt-2 flex-row gap-2">
        {DIFFICULTIES.map((d) => (
          <Chip
            key={d}
            label={d}
            active={state.difficulty === d}
            onPress={() => update({ difficulty: d })}
            className="flex-1"
          />
        ))}
      </View>

      <Text className="mt-6 text-lg font-semibold text-neutral-900 dark:text-neutral-50">
        Ingredients ({state.ingredients.length})
      </Text>
      <View className="mt-2 gap-2">
        {state.ingredients.map((ing, idx) => (
          <View key={idx} className="flex-row items-center gap-2">
            <TextInput
              value={ing.quantity}
              onChangeText={(v) => updateIngredient(idx, "quantity", v)}
              placeholder="Qty"
              placeholderTextColor="#9CA3AF"
              className={`w-16 ${fieldClass}`}
            />
            <TextInput
              value={ing.name}
              onChangeText={(v) => updateIngredient(idx, "name", v)}
              placeholder="Ingredient"
              placeholderTextColor="#9CA3AF"
              className={`flex-1 ${fieldClass}`}
            />
            <Pressable onPress={() => removeIngredient(idx)} className="px-2 py-1" hitSlop={8}>
              <Text className="text-neutral-500 dark:text-neutral-400">✕</Text>
            </Pressable>
          </View>
        ))}
        <View className="flex-row items-center gap-2">
          <TextInput
            value={newIngredientQty}
            onChangeText={setNewIngredientQty}
            placeholder="Qty"
            placeholderTextColor="#9CA3AF"
            className={`w-16 ${fieldClass}`}
          />
          <TextInput
            value={newIngredientName}
            onChangeText={setNewIngredientName}
            onSubmitEditing={addIngredient}
            placeholder="Add an ingredient..."
            placeholderTextColor="#9CA3AF"
            className={`flex-1 ${fieldClass}`}
          />
          <Button size="sm" fullWidth={false} variant="outline" onPress={addIngredient}>
            + Add
          </Button>
        </View>
      </View>

      <Text className="mt-6 text-lg font-semibold text-neutral-900 dark:text-neutral-50">
        Steps ({state.steps.length})
      </Text>
      <View className="mt-2 gap-2">
        {state.steps.map((step, idx) => (
          <View key={idx} className="flex-row items-start gap-2">
            <Text className="mt-2 text-sm font-semibold text-neutral-900 dark:text-neutral-50">
              {idx + 1}.
            </Text>
            <TextInput
              value={step.instructionText}
              onChangeText={(v) => updateStep(idx, v)}
              multiline
              className={`flex-1 min-h-10 ${fieldClass}`}
              style={{ textAlignVertical: "top" }}
            />
            <Pressable onPress={() => removeStep(idx)} className="mt-2 px-2 py-1" hitSlop={8}>
              <Text className="text-neutral-500 dark:text-neutral-400">✕</Text>
            </Pressable>
          </View>
        ))}
        <View className="flex-row items-start gap-2">
          <TextInput
            value={newStepText}
            onChangeText={setNewStepText}
            placeholder="Add a step..."
            placeholderTextColor="#9CA3AF"
            multiline
            className={`flex-1 min-h-10 ${fieldClass}`}
            style={{ textAlignVertical: "top" }}
          />
          <Button size="sm" fullWidth={false} variant="outline" onPress={addStep}>
            + Add
          </Button>
        </View>
      </View>

      <View className="mt-6 gap-3">
        <View className="flex-row gap-3">
          <Button className="flex-1" variant="outline" onPress={() => router.back()}>
            ← Back
          </Button>
          <Button className="flex-1" variant="outline" onPress={handleImprove} loading={loading}>
            {loading ? "Improving..." : "✨ Improve"}
          </Button>
        </View>
        <Button onPress={() => router.push("/create/details")}>Continue to Details →</Button>
        <Button variant="ghost" onPress={confirmReset}>
          🗑️ Reset recipe
        </Button>
      </View>
    </ScreenContainer>
  );
}
