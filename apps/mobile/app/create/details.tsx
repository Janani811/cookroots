import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { CreateSteps } from "@/components/create/CreateSteps";
import { MethodSteps, RecipeFacts } from "@/components/recipe/RecipeDetailParts";
import { RecipeImage } from "@/components/recipe/RecipeImage";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { StickyFooter } from "@/components/ui/StickyFooter";
import { Text } from "@/components/ui/Text";
import { api } from "@/lib/api";
import { useCreateRecipe } from "@/lib/create-recipe-context";
import { useToast } from "@/lib/toast-context";

/** Step 3: see it the way readers will, then publish. */
export default function CreateDetailsScreen() {
  const { state, reset } = useCreateRecipe();
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  async function handlePublish() {
    if (!state.title.trim()) {
      toast.error("Recipe title is required");
      return;
    }
    if (state.ingredients.length === 0) {
      toast.error("At least one ingredient is required");
      return;
    }
    if (state.steps.length === 0) {
      toast.error("At least one step is required");
      return;
    }

    setLoading(true);
    try {
      const created = await api.createRecipe({
        title: state.title,
        description: state.description,
        difficulty: state.difficulty,
        tags: state.tags,
        ingredients: state.ingredients,
        steps: state.steps,
        cookingTimeMinutes: state.cookingTimeMinutes,
      });
      reset();
      toast.success("Published! Your recipe is live");
      if (created?.id) router.replace(`/recipes/${created.id}`);
      else router.replace("/my-recipes");
    } catch (err) {
      toast.fromError(err, "Couldn't publish the recipe. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <View className="flex-1 bg-background">
      <ScreenContainer>
        <CreateSteps current={3} />
        <Text variant="title" className="mt-7">
          Ready to share?
        </Text>
        <Text variant="body" tone="soft" className="mt-2">
          This is how cooks will see it. You can edit anytime after publishing.
        </Text>

        <View className="mt-6 overflow-hidden rounded-media bg-surface">
          <RecipeImage id={state.title || "draft"} title={state.title || "Recipe"} imageUrl={null} className="h-44 w-full" initialSize={72} />
          <View className="p-5">
            {state.tags.length > 0 ? (
              <Text variant="overline" tone="secondary">
                {state.tags.slice(0, 3).join(" · ")}
              </Text>
            ) : null}
            <Text variant="title" className="mt-1.5">
              {state.title || "Untitled recipe"}
            </Text>
            {state.description ? (
              <Text variant="body" tone="soft" className="mt-2">
                {state.description}
              </Text>
            ) : null}
          </View>
        </View>

        <View className="mt-4">
          <RecipeFacts
            minutes={state.cookingTimeMinutes}
            difficulty={state.difficulty}
            ingredients={state.ingredients.length}
            steps={state.steps.length}
          />
        </View>

        <SectionHeader title="Ingredients" className="mt-8" />
        <View className="mt-3 rounded-card bg-surface px-4">
          {state.ingredients.map((ing, idx) => (
            <View
              key={idx}
              className={`flex-row items-center justify-between gap-4 py-3 ${idx < state.ingredients.length - 1 ? "border-b border-line" : ""}`}
            >
              <Text variant="body" className="flex-1">
                {ing.name}
              </Text>
              <Text variant="label" tone="soft">
                {ing.quantity}
              </Text>
            </View>
          ))}
        </View>

        <SectionHeader title="Method" className="mt-8" />
        <View className="mt-4">
          <MethodSteps steps={state.steps} />
        </View>

        <View className="mt-6 flex-row items-start gap-3 rounded-card bg-primary-soft p-4">
          <Icon name="camera-outline" size={18} color="primary" />
          <Text variant="bodySm" tone="primary" className="flex-1">
            Add a cover photo and choose who can see it from Edit once it's published.
          </Text>
        </View>
      </ScreenContainer>

      <StickyFooter>
        <Button variant="outline" size="lg" onPress={() => router.back()} accessibilityLabel="Back to editing">
          Edit
        </Button>
        <Button size="lg" className="flex-1" fullWidth icon="paper-plane-outline" onPress={handlePublish} loading={loading}>
          Publish recipe
        </Button>
      </StickyFooter>
    </View>
  );
}
