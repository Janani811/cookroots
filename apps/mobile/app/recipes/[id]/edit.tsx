import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { ImagePickerField } from "@/components/ImagePickerField";
import { EditorSection, IngredientEditor, StepEditor, TagEditor } from "@/components/recipe-editor/EditorParts";
import { RecipeDetailSkeleton } from "@/components/Skeletons";
import { StatusView } from "@/components/StatusView";
import { Button } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { PressableScale } from "@/components/ui/PressableScale";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StickyFooter } from "@/components/ui/StickyFooter";
import { Text } from "@/components/ui/Text";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";
import { DIFFICULTY_LABEL } from "@/lib/format";
import { useColors } from "@/lib/theme-context";
import { useToast } from "@/lib/toast-context";
import type { Difficulty, Ingredient, Step, Visibility } from "@/lib/types";

const VISIBILITY: { value: Visibility; icon: IconName; title: string; caption: string }[] = [
  { value: "public", icon: "earth-outline", title: "Public", caption: "Anyone can find and cook it" },
  { value: "private", icon: "lock-closed-outline", title: "Private", caption: "Only you can see it" },
];

export default function EditRecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const colors = useColors();
  const toast = useToast();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [visibility, setVisibility] = useState<Visibility>("public");
  const [cookingTime, setCookingTime] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [steps, setSteps] = useState<Step[]>([]);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [titleError, setTitleError] = useState<string | null>(null);
  const [polishingIdx, setPolishingIdx] = useState<number | null>(null);
  const [language, setLanguage] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (authLoading || !id) return;
    if (!user) {
      router.replace("/(auth)/login");
      return;
    }
    api
      .getRecipe(id)
      .then((recipe) => {
        if (recipe.createdBy !== user.id) {
          setLoadError("This isn't your recipe to edit.");
          return;
        }
        setTitle(recipe.title);
        setImageUrl(recipe.imageUrl || null);
        setDescription(recipe.description || "");
        setDifficulty(recipe.difficulty || "medium");
        setVisibility(recipe.visibility || "public");
        setCookingTime(recipe.cookingTimeMinutes ? String(recipe.cookingTimeMinutes) : "");
        setTags(recipe.tags || []);
        setLanguage(recipe.language ?? undefined);
        setIngredients((recipe.ingredients || []).map((i) => ({ name: i.name, quantity: i.quantity })));
        setSteps(
          (recipe.steps || []).map((s, idx) => ({
            stepNumber: s.stepNumber || idx + 1,
            instructionText: s.instructionText,
          }))
        );
      })
      .catch(() => setLoadError("Couldn't load this recipe."))
      .finally(() => setLoading(false));
  }, [id, user, authLoading]);

  async function handlePolishStep(idx: number) {
    const target = steps[idx];
    if (!target?.instructionText.trim()) return;
    setPolishingIdx(idx);
    try {
      const { text } = await api.polishStep(target.instructionText, language);
      setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, instructionText: text } : s)));
    } catch (err) {
      toast.fromError(err, "Couldn't polish that step");
    } finally {
      setPolishingIdx(null);
    }
  }

  async function handleSave() {
    if (!title.trim()) {
      setTitleError("Give your recipe a name.");
      return;
    }
    setSaving(true);
    try {
      await api.updateRecipe(id, {
        title,
        description,
        difficulty,
        cookingTimeMinutes: cookingTime ? Number(cookingTime) : null,
        tags,
        ingredients,
        steps: steps.map((s, idx) => ({ stepNumber: idx + 1, instructionText: s.instructionText })),
        status: "published",
        imageUrl: imageUrl ?? undefined,
        visibility,
      });
      toast.success("Changes saved");
      router.replace(`/recipes/${id}`);
    } catch (err) {
      toast.fromError(err, "Couldn't save your changes");
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete() {
    Alert.alert("Delete this recipe?", "It will be removed for everyone, along with its comments and photos. This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setDeleting(true);
          try {
            await api.deleteRecipe(id);
            toast.show("Recipe deleted");
            // Drop the deleted recipe's screens, then show the owner's list.
            router.dismissAll();
            router.push("/my-recipes");
          } catch (err) {
            toast.fromError(err, "Couldn't delete the recipe");
            setDeleting(false);
          }
        },
      },
    ]);
  }

  if (loading || authLoading) return <RecipeDetailSkeleton />;

  if (loadError && !title) {
    return (
      <View className="flex-1 bg-background">
        <StatusView
          icon="lock-closed-outline"
          title="Can't edit this recipe"
          description={loadError}
          actions={[{ label: "Go back", onPress: () => router.back() }]}
        />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background">
      <ScreenContainer>
        <ImagePickerField label="Cover photo" imageUrl={imageUrl} onChange={setImageUrl} hint="A good photo makes people want to cook it" />

        <EditorSection icon="document-text-outline" title="The basics" className="mt-5">
          <Input
            label="Title"
            value={title}
            onChangeText={(v) => {
              if (titleError) setTitleError(null);
              setTitle(v);
            }}
            error={titleError}
          />
          <Input className="mt-4" label="Description" value={description} onChangeText={setDescription} multiline />
        </EditorSection>

        <EditorSection icon="options-outline" title="Details" className="mt-4">
          <Text variant="label" tone="soft" className="mb-2">
            Difficulty
          </Text>
          <SegmentedControl<Difficulty>
            value={difficulty}
            onChange={setDifficulty}
            segments={(["easy", "medium", "hard"] as const).map((d) => ({ value: d, label: DIFFICULTY_LABEL[d] }))}
          />
          <Input
            className="mt-4"
            label="Total time (minutes)"
            icon="time-outline"
            value={cookingTime}
            onChangeText={(v) => setCookingTime(v.replace(/\D/g, ""))}
            keyboardType="number-pad"
          />
          <Text variant="label" tone="soft" className="mb-2 mt-4">
            Tags
          </Text>
          <TagEditor tags={tags} onChange={setTags} />
        </EditorSection>

        <EditorSection icon="eye-outline" title="Who can see it" className="mt-4">
          <View className="flex-row gap-3" accessibilityRole="radiogroup">
            {VISIBILITY.map((v) => {
              const active = visibility === v.value;
              return (
                <PressableScale
                  key={v.value}
                  onPress={() => setVisibility(v.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  className={cn("flex-1 rounded-2xl border-2 p-3.5", active ? "border-primary bg-primary-soft" : "border-line")}
                >
                  <Icon name={v.icon} size={20} color={active ? colors.primary : colors.inkSoft} />
                  <Text variant="label" className="mt-2">
                    {v.title}
                  </Text>
                  <Text variant="caption" tone="muted" className="mt-0.5">
                    {v.caption}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        </EditorSection>

        <EditorSection icon="basket-outline" title="Ingredients" subtitle={`${ingredients.length} items`} className="mt-4">
          <IngredientEditor ingredients={ingredients} onChange={setIngredients} />
        </EditorSection>

        <EditorSection icon="list-outline" title="Method" subtitle={`${steps.length} steps`} className="mt-4">
          <StepEditor steps={steps} onChange={setSteps} onPolish={handlePolishStep} polishingIndex={polishingIdx} />
        </EditorSection>

        <Button variant="danger" icon="trash-outline" className="mt-8 self-center" onPress={confirmDelete} loading={deleting}>
          Delete recipe
        </Button>
      </ScreenContainer>

      <StickyFooter>
        <Button variant="outline" size="lg" onPress={() => router.back()} disabled={saving}>
          Cancel
        </Button>
        <Button size="lg" className="flex-1" fullWidth icon="checkmark" onPress={handleSave} loading={saving}>
          Save changes
        </Button>
      </StickyFooter>
    </View>
  );
}
