import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Dialog } from "@/components/ui/Dialog";
import { AuthGate } from "@/components/AuthGate";
import { AppearanceSelector, Panel, SectionTitle, Stat, ToolCard } from "@/components/profile/ProfileParts";
import { PushPreference } from "@/components/profile/PushPreference";
import { LinkChip } from "@/components/ProfileHeader";
import { RecipeCard } from "@/components/recipe/RecipeCard";
import { RecipeTileSkeleton } from "@/components/Skeletons";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { BrandMark, TAGLINE } from "@/components/ui/BrandMark";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { ListGroup, ListRow } from "@/components/ui/ListRow";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { Text } from "@/components/ui/Text";
import { VerifyEmailBanner } from "@/components/VerifyEmailBanner";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useFocusedStatusBar } from "@/lib/hooks/use-status-bar";
import { formatCount } from "@/lib/format";
import { openPrivacyPolicy } from "@/lib/links";
import { useSaved } from "@/lib/saved-context";
import { useColors, useTheme } from "@/lib/theme-context";
import type { RecipeSummary } from "@/lib/types";

const TILE_WIDTH = 148;

/** Compact call to action: first recipe (no recipes yet) or another one. */
function CreatePrompt({ first }: { first: boolean }) {
  if (first) {
    return (
      <Panel className="p-4">
        <View className="flex-row items-center gap-3.5">
          <View className="h-11 w-11 items-center justify-center rounded-full bg-secondary-soft">
            <Icon name="restaurant-outline" size={20} color="secondary" />
          </View>
          <View className="flex-1">
            <Text variant="subheading">Share your first recipe</Text>
            <Text variant="bodySm" tone="muted" className="mt-0.5">
              Speak it, write it, or build it by hand.
            </Text>
          </View>
        </View>
        <Button size="sm" icon="add" className="mt-3.5 self-start" onPress={() => router.push("/(tabs)/create")}>
          Create a recipe
        </Button>
      </Panel>
    );
  }
  return (
    <Pressable
      onPress={() => router.push("/(tabs)/create")}
      accessibilityRole="button"
      accessibilityLabel="Share another recipe"
      className="flex-row items-center gap-3 rounded-2xl border border-dashed border-line-strong px-4 py-3 active:bg-sunken"
    >
      <View className="h-9 w-9 items-center justify-center rounded-full bg-primary-soft">
        <Icon name="add" size={18} color="primary" />
      </View>
      <View className="flex-1">
        <Text variant="label">Share another recipe</Text>
        <Text variant="caption" tone="muted">
          Speak it, write it, or build it by hand.
        </Text>
      </View>
      <Icon name="chevron-forward" size={16} color="muted" />
    </Pressable>
  );
}

export default function ProfileScreen() {
  const { user, loading: authLoading, logout } = useAuth();
  const { preference, setTheme, theme } = useTheme();
  const colors = useColors();
  const { savedCount } = useSaved();
  const [recipes, setRecipes] = useState<RecipeSummary[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  useFocusedStatusBar(theme === "dark" ? "light" : "dark");

  const loadProfile = useCallback(async () => {
    if (!user?.id) return;
    await Promise.all([
      api
        .getAllRecipes({ createdBy: user.id })
        .then((data) => setRecipes(Array.isArray(data) ? data : []))
        .catch(() => setRecipes((prev) => prev ?? [])),
      api
        .getUnreadNotificationCount()
        .then((r) => setUnread(r.count))
        .catch(() => {}),
    ]);
  }, [user?.id]);

  // My recipes (the old Dashboard) live here; refresh on focus.
  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile])
  );

  // Still checking the saved session: don't flash "Join the table" first.
  if (authLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-background" accessibilityLabel="Loading your profile">
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!user) {
    return (
      <AuthGate
        icon="person-circle-outline"
        title="Join the table."
        description="Create a profile to share your recipes, save favourites and keep your kitchen organised."
        perks={[
          { icon: "book-outline", text: "Your own recipe collection, always with you" },
          { icon: "cart-outline", text: "Grocery lists made from any recipe" },
          { icon: "notifications-outline", text: "Know when someone cooks your dish" },
        ]}
      />
    );
  }

  const loaded = recipes !== null;
  const list = recipes ?? [];
  const publicCount = list.filter((r) => r.visibility !== "private").length;
  const privateCount = list.length - publicCount;
  const likes = list.reduce((sum, r) => sum + (r.likesCount || 0), 0);
  const comments = list.reduce((sum, r) => sum + (r.commentsCount || 0), 0);
  const rated = list.filter((r) => r.ratingsCount && r.averageRating);
  const avgRating = rated.length ? rated.reduce((s, r) => s + (r.averageRating ?? 0), 0) / rated.length : null;

  const website = user.website?.trim();
  const websiteUrl = website ? (/^https?:\/\//i.test(website) ? website : `https://${website}`) : null;
  const instagram = user.instagram?.trim().replace(/^@/, "");

  function confirmSignOut() {
    Dialog.confirm({
      title: "Sign out?",
      message: "You can sign back in any time.",
      confirmText: "Sign out",
      destructive: true,
      onConfirm: () => logout(),
    });
  }

  return (
    <ScreenContainer
      topInset
      tabBar
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await loadProfile();
            setRefreshing(false);
          }}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      {/* ── Profile header ─────────────────────────────── */}
      <View className="flex-row items-center gap-5">
        <Pressable
          onPress={() => router.push("/edit-profile")}
          accessibilityRole="button"
          accessibilityLabel="Change profile photo"
        >
          <Avatar uri={user.profileImage} name={user.name} size="xl" ring />
          <View className="absolute bottom-0.5 right-0.5 h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-primary">
            <Icon name="camera" size={13} color="onPrimary" />
          </View>
        </Pressable>
        <View className="flex-1 flex-row">
          <Stat
            className="flex-1"
            value={loaded ? String(list.length) : null}
            label={list.length === 1 ? "Recipe" : "Recipes"}
            onPress={() => router.push("/my-recipes")}
          />
          <Stat className="flex-1" value={String(savedCount)} label="Saved" onPress={() => router.push("/(tabs)/saved")} />
          <Stat className="flex-1" value={loaded ? formatCount(likes) : null} label="Likes" />
        </View>
      </View>

      <Text variant="title" className="mt-4" numberOfLines={2}>
        {user.name || "CookRoots cook"}
      </Text>
      {user.location ? (
        <View className="mt-1 flex-row items-center gap-1">
          <Icon name="location-outline" size={14} color="muted" />
          <Text variant="bodySm" tone="muted">
            {user.location}
          </Text>
        </View>
      ) : null}
      {user.bio ? (
        <Text variant="body" tone="soft" className="mt-2">
          {user.bio}
        </Text>
      ) : (
        <Pressable onPress={() => router.push("/edit-profile")} accessibilityRole="button" className="mt-2 self-start active:opacity-60">
          <Text variant="bodySm" tone="muted">
            Add a short bio so other cooks know your story.{" "}
            <Text variant="bodySm" tone="primary" className="font-sans-semibold">
              Add bio
            </Text>
          </Text>
        </Pressable>
      )}

      {websiteUrl || instagram || user.dietaryPreferences?.length ? (
        <View className="mt-3 flex-row flex-wrap gap-2">
          {websiteUrl ? <LinkChip icon="globe-outline" label={website!.replace(/^https?:\/\//i, "")} url={websiteUrl} /> : null}
          {instagram ? <LinkChip icon="logo-instagram" label={`@${instagram}`} url={`https://instagram.com/${instagram}`} /> : null}
          {user.dietaryPreferences?.map((pref) => (
            <Badge key={pref} tone="success" icon="leaf">
              {pref}
            </Badge>
          ))}
        </View>
      ) : null}

      <View className="mt-4 flex-row gap-2.5">
        <Button variant="outline" size="sm" icon="create-outline" className="flex-1" fullWidth onPress={() => router.push("/edit-profile")}>
          Edit profile
        </Button>
        <Button
          variant="secondary"
          size="sm"
          icon="eye-outline"
          className="flex-1"
          fullWidth
          onPress={() => router.push(`/users/${user.id}`)}
          accessibilityLabel="Preview your public profile"
        >
          Public profile
        </Button>
      </View>

      <VerifyEmailBanner className="mt-5" />

      {/* ── My cooking ─────────────────────────────────── */}
      <SectionTitle
        className="mt-8"
        title="My cooking"
        actionLabel={list.length ? "Manage" : undefined}
        onAction={() => router.push("/my-recipes")}
      />
      <Panel className="flex-row px-1 py-2.5">
        <Stat
          className="flex-1"
          value={loaded ? String(publicCount) : null}
          label="Published"
          onPress={() => router.push({ pathname: "/my-recipes", params: { tab: "public" } })}
        />
        <View className="my-2 w-px bg-line" />
        <Stat
          className="flex-1"
          value={loaded ? String(privateCount) : null}
          label="Private"
          onPress={() => router.push({ pathname: "/my-recipes", params: { tab: "private" } })}
        />
        <View className="my-2 w-px bg-line" />
        <Stat
          className="flex-1"
          icon={avgRating !== null ? "star" : undefined}
          value={loaded ? (avgRating !== null ? avgRating.toFixed(1) : "–") : null}
          label="Avg rating"
          onPress={() => router.push("/my-recipes")}
        />
        <View className="my-2 w-px bg-line" />
        <Stat className="flex-1" value={loaded ? formatCount(comments) : null} label="Comments" onPress={() => router.push("/my-recipes")} />
      </Panel>

      {!loaded ? (
        <View className="mt-4 flex-row gap-3.5">
          <View style={{ width: TILE_WIDTH }}>
            <RecipeTileSkeleton />
          </View>
          <View style={{ width: TILE_WIDTH }}>
            <RecipeTileSkeleton />
          </View>
        </View>
      ) : list.length ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -20 }}
          className="mt-4"
          contentContainerStyle={{ paddingHorizontal: 20, gap: 14 }}
        >
          {list.slice(0, 8).map((r) => (
            <View key={r.id} style={{ width: TILE_WIDTH }}>
              <RecipeCard variant="tile" recipe={{ ...r, author: null }} showSave={false} onPress={() => router.push(`/recipes/${r.id}`)} />
            </View>
          ))}
        </ScrollView>
      ) : null}
      {loaded ? (
        <View className="mt-4">
          <CreatePrompt first={list.length === 0} />
        </View>
      ) : null}

      {/* ── Kitchen tools ─────────────────────────────── */}
      <SectionTitle className="mt-8" title="Kitchen tools" />
      <View className="gap-3">
        <View className="flex-row gap-3">
          <ToolCard icon="cart-outline" tone="secondary" title="Grocery lists" description="Plan your next shop" onPress={() => router.push("/grocery")} />
          <ToolCard
            icon="notifications-outline"
            tone="accent"
            title="Notifications"
            description={unread ? `${unread} new · Stay up to date` : "Stay up to date"}
            badge={unread}
            onPress={() => router.push("/notifications")}
          />
        </View>
        <View className="flex-row gap-3">
          <ToolCard
            icon="sparkles-outline"
            title="What can I cook?"
            description="Find recipes using your ingredients"
            onPress={() => router.push("/recipes/match")}
          />
          <ToolCard icon="book-outline" title="My recipes" description="Manage your creations" onPress={() => router.push("/my-recipes")} />
        </View>
      </View>

      {/* ── Preferences ───────────────────────────────── */}
      <SectionTitle className="mt-8" title="Preferences" />
      <Panel className="p-4">
        <View className="mb-3 flex-row items-center gap-3">
          <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
            <Icon name="contrast-outline" size={18} color="primary" />
          </View>
          <View className="flex-1">
            <Text variant="label" className="text-[15px]">
              Appearance
            </Text>
            <Text variant="caption" tone="muted">
              {preference === "system" ? "Matches your phone" : preference === "dark" ? "Always dark" : "Always light"}
            </Text>
          </View>
        </View>
        <AppearanceSelector value={preference} onChange={setTheme} />
        <View className="my-4 h-px bg-line" />
        <PushPreference />
      </Panel>

      {/* ── Account ───────────────────────────────────── */}
      <SectionTitle className="mt-8" title="Account" />
      <ListGroup className="border border-line">
        <ListRow icon="mail-outline" title="Email" subtitle={user.email} />
        <ListRow icon="person-outline" title="Edit profile" subtitle="Name, photo, bio and links" onPress={() => router.push("/edit-profile")} />
        <ListRow icon="eye-outline" title="View public profile" subtitle="See what other cooks see" onPress={() => router.push(`/users/${user.id}`)} />
        <ListRow icon="ban-outline" title="Blocked people" subtitle="Unblock cooks you've blocked" onPress={() => router.push("/blocked-users")} />
        <ListRow icon="shield-checkmark-outline" title="Privacy policy" subtitle="What we collect and why" onPress={openPrivacyPolicy} last />
      </ListGroup>
      <ListGroup className="mt-3 border border-line">
        <ListRow icon="log-out-outline" title="Sign out" destructive onPress={confirmSignOut} />
        <ListRow icon="trash-outline" title="Delete account" destructive onPress={() => router.push("/delete-account")} last />
      </ListGroup>

      <View className="mt-10 items-center opacity-80">
        <BrandMark size={26} wordmark={false} />
        <Text variant="raw" tone="muted" className="mt-2 font-serif-italic text-[14px] leading-[18px]">
          {TAGLINE}
        </Text>
      </View>
    </ScreenContainer>
  );
}
