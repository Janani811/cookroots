import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Share, View } from "react-native";
import { ProfileHeader } from "@/components/ProfileHeader";
import { RecipeCard } from "@/components/recipe/RecipeCard";
import { ProfileSkeleton } from "@/components/Skeletons";
import { StatusView } from "@/components/StatusView";
import { IconButton } from "@/components/ui/IconButton";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { signatureRecipe } from "@/lib/categories";
import { firstName, formatCount } from "@/lib/format";
import { useFocusedStatusBar } from "@/lib/hooks/use-status-bar";
import type { PublicUser, RecipeSummary } from "@/lib/types";

function pairs<T>(items: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += 2) out.push(items.slice(i, i + 2));
  return out;
}

export default function PublicProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user: viewer } = useAuth();
  const [profile, setProfile] = useState<PublicUser | null>(null);
  const [recipes, setRecipes] = useState<RecipeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const isSelf = !!viewer && viewer.id === id;
  useFocusedStatusBar("light");
  const signature = useMemo(() => signatureRecipe(recipes), [recipes]);
  // The signature dish gets its own feature card, so the grid skips it.
  const rest = useMemo(
    () => (signature && recipes.length > 1 ? recipes.filter((r) => r.id !== signature.id) : recipes),
    [recipes, signature]
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);

    Promise.all([api.getUserProfile(id).catch(() => null), api.getRecipes({ createdBy: id }).catch(() => [])]).then(
      ([userResult, recipeResult]) => {
        if (cancelled) return;
        if (!userResult) {
          setNotFound(true);
        } else {
          setProfile(userResult);
          // Your own preview shows what others see: public recipes only.
          const rows = Array.isArray(recipeResult) ? recipeResult : [];
          setRecipes(rows.filter((r) => r.visibility !== "private"));
        }
        setLoading(false);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) return <ProfileSkeleton />;

  if (notFound || !profile) {
    return (
      <View className="flex-1 bg-background pt-16">
        <StatusView
          icon="person-outline"
          title="Cook not found"
          description="This profile doesn't exist or is no longer available."
          actions={[{ label: "Explore recipes", onPress: () => router.replace("/(tabs)/browse") }]}
        />
      </View>
    );
  }

  const likes = recipes.reduce((sum, r) => sum + (r.likesCount || 0), 0);
  const made = recipes.reduce((sum, r) => sum + (r.ratingsCount || 0), 0);
  const who = isSelf ? "you" : firstName(profile.name) ?? "this cook";

  function shareProfile() {
    if (!profile) return;
    const baseUrl = (process.env.EXPO_PUBLIC_WEB_URL ?? "https://cookroots.vercel.app").trim().replace(/\/+$/, "");
    const url = `${baseUrl}/users/${profile.id}`;
    const name = profile.name || "A CookRoots cook";
    Share.share({
      title: `${name} on CookRoots`,
      message: `${name} on CookRoots — ${url}`,
      url,
    }).catch(() => {});
  }

  return (
    <ScreenContainer padded={false}>
      <ProfileHeader
        profile={profile}
        coverImageUrl={signature?.imageUrl}
        topRight={<IconButton icon="share-outline" variant="overlay" onPress={shareProfile} accessibilityLabel="Share profile" />}
        stats={[
          { label: "Recipes", value: String(recipes.length) },
          { label: "Likes", value: formatCount(likes) },
          { label: "Ratings", value: formatCount(made) },
        ]}
      />

      {signature && recipes.length > 1 ? (
        <View className="mt-9 px-5">
          <SectionHeader kicker="Signature dish" title={isSelf ? "Your most loved" : firstName(profile.name) ? `${firstName(profile.name)}'s most loved` : "Most loved"} />
          <RecipeCard variant="feature" className="mt-4" recipe={signature} onPress={() => router.push(`/recipes/${signature.id}`)} />
        </View>
      ) : null}

      <View className="mt-9 px-5">
        <SectionHeader kicker={isSelf ? "How others see you" : "Their kitchen"} title={signature && recipes.length > 1 ? `More from ${who}` : `Recipes by ${who}`} />
        <View className="mt-5">
          {recipes.length === 0 ? (
            <StatusView compact icon="book-outline" title="No public recipes yet" description={`When ${who} shares a recipe, it'll show up here.`} />
          ) : (
            <View className="gap-6">
              {pairs(rest).map((row) => (
                <View key={row[0].id} className="flex-row gap-4">
                  {row.map((item) => (
                    <RecipeCard key={item.id} variant="tile" recipe={item} onPress={() => router.push(`/recipes/${item.id}`)} />
                  ))}
                  {row.length === 1 ? <View className="flex-1" /> : null}
                </View>
              ))}
            </View>
          )}
        </View>
      </View>
    </ScreenContainer>
  );
}
