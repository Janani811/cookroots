import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import { ProfileSkeleton } from "@/components/Skeletons";
import { StatusView } from "@/components/StatusView";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { RecipeListItem } from "@/components/RecipeListItem";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export default function PublicProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user: viewer } = useAuth();
  const [profile, setProfile] = useState<any | null>(null);
  const [recipes, setRecipes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    // Own public profile is just the Profile tab with extra steps.
    if (viewer && viewer.id === id) {
      router.replace("/profile");
    }
  }, [viewer, id]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);

    Promise.all([
      api.getUserProfile(id).catch(() => null),
      api.getRecipes({ createdBy: id }).catch(() => []),
    ]).then(([userResult, recipeResult]) => {
      if (cancelled) return;
      if (!userResult) {
        setNotFound(true);
      } else {
        setProfile(userResult);
        setRecipes(Array.isArray(recipeResult) ? recipeResult : []);
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return <ProfileSkeleton />;
  }

  if (notFound || !profile) {
    return (
      <View className="flex-1 bg-white dark:bg-neutral-950">
        <StatusView
          emoji="🧑‍🍳"
          title="Cook not found"
          description="This profile doesn&apos;t exist or is no longer available."
          actions={[{ label: "Browse recipes", onPress: () => router.replace("/(tabs)/browse") }]}
        />
      </View>
    );
  }

  return (
    <ScreenContainer>
      <View className="flex-row items-center gap-4">
        <View className="h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-primary">
          {profile.profileImage ? (
            <Image source={{ uri: profile.profileImage }} className="h-full w-full" resizeMode="cover" />
          ) : (
            <Text className="text-xl font-bold text-white">
              {profile.name?.charAt(0)?.toUpperCase() || "U"}
            </Text>
          )}
        </View>
        <View className="flex-1">
          <Text className="text-2xl font-bold text-neutral-900 dark:text-neutral-50">{profile.name}</Text>
          {profile.location ? (
            <Text className="text-neutral-500 dark:text-neutral-400">{profile.location}</Text>
          ) : null}
        </View>
      </View>

      {profile.bio ? (
        <Text className="mt-4 text-neutral-700 dark:text-neutral-300">{profile.bio}</Text>
      ) : null}

      {profile.dietaryPreferences?.length ? (
        <View className="mt-3 flex-row flex-wrap gap-2">
          {profile.dietaryPreferences.map((pref: string) => (
            <Badge key={pref}>{pref}</Badge>
          ))}
        </View>
      ) : null}

      <Card className="mt-6">
        <Text className="mb-3 text-lg font-semibold text-neutral-900 dark:text-neutral-50">
          Recipes by {profile.name}
        </Text>
        {recipes.length === 0 ? (
          <Text className="text-neutral-500 dark:text-neutral-400">No public recipes yet.</Text>
        ) : (
          recipes.map((item) => (
            <RecipeListItem key={item.id} recipe={item} onPress={() => router.push(`/recipes/${item.id}`)} />
          ))
        )}
      </Card>
    </ScreenContainer>
  );
}
