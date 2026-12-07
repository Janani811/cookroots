import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Skeleton } from "@/components/ui/Skeleton";

/** Same shape as a `tile` RecipeCard. */
export function RecipeTileSkeleton() {
  return (
    <View className="flex-1">
      <Skeleton className="w-full rounded-card" style={{ aspectRatio: 0.82 }} />
      <Skeleton className="mt-3 h-4" width="85%" />
      <Skeleton className="mt-2 h-3" width="50%" />
    </View>
  );
}

/** Two-column grid of tile placeholders. */
export function RecipeGridSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <View className="gap-6" accessibilityLabel="Loading recipes" accessibilityRole="progressbar">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} className="flex-row gap-4">
          <RecipeTileSkeleton />
          <RecipeTileSkeleton />
        </View>
      ))}
    </View>
  );
}

/** Same shape as a `row` RecipeCard. */
export function RecipeRowSkeleton() {
  return (
    <View className="flex-row items-center gap-3.5">
      <Skeleton className="h-[84px] w-[84px] rounded-2xl" />
      <View className="flex-1 gap-2">
        <Skeleton className="h-3" width="30%" />
        <Skeleton className="h-4" width="80%" />
        <Skeleton className="h-3" width="45%" />
      </View>
    </View>
  );
}

export function RecipeListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <View className="gap-5" accessibilityLabel="Loading recipes" accessibilityRole="progressbar">
      {Array.from({ length: count }, (_, i) => (
        <RecipeRowSkeleton key={i} />
      ))}
    </View>
  );
}

/** Home: hero + carousel placeholders. */
export function HomeSkeleton() {
  return (
    <View accessibilityLabel="Loading" accessibilityRole="progressbar">
      <View className="overflow-hidden rounded-[22px] border border-line bg-surface">
        <Skeleton className="w-full rounded-none" style={{ aspectRatio: 1.5 }} />
        <View className="p-4">
          <Skeleton className="h-3" width="25%" />
          <Skeleton className="mt-2.5 h-6" width="70%" />
          <Skeleton className="mt-2.5 h-3.5" width="90%" />
          <Skeleton className="mt-4 h-3" width="40%" />
        </View>
      </View>
      <Skeleton className="mt-10 h-6" width="45%" />
      <View className="mt-4 flex-row gap-2.5">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="rounded-2xl" style={{ width: 118, height: 112 }} />
        ))}
      </View>
      <Skeleton className="mt-10 h-6" width="55%" />
      <View className="mt-4 flex-row gap-4">
        {[0, 1].map((i) => (
          <View key={i} style={{ width: 232 }}>
            <Skeleton className="w-full rounded-2xl" style={{ aspectRatio: 1.3 }} />
            <Skeleton className="mt-3 h-4" width="70%" />
          </View>
        ))}
      </View>
    </View>
  );
}

/** Rows for simple lists (grocery lists, notifications). */
export function RowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <View className="gap-3" accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} className="flex-row items-center gap-3 rounded-card bg-surface p-4">
          <Skeleton className="h-11 w-11 rounded-full" />
          <View className="flex-1 gap-2">
            <Skeleton className="h-4" width="65%" />
            <Skeleton className="h-3" width="35%" />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Full-screen placeholder matching the recipe detail layout. */
export function RecipeDetailSkeleton() {
  return (
    <View className="flex-1 bg-background" accessibilityLabel="Loading recipe" accessibilityRole="progressbar">
      <Skeleton className="h-[380px] w-full rounded-none" />
      <View className="-mt-7 flex-1 rounded-t-sheet bg-background px-5 pt-7">
        <Skeleton className="h-3" width="25%" />
        <Skeleton className="mt-3 h-8" width="85%" />
        <Skeleton className="mt-2 h-8" width="55%" />
        <Skeleton className="mt-4 h-4" width="95%" />
        <Skeleton className="mt-2 h-4" width="70%" />
        <View className="mt-6 flex-row gap-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 flex-1 rounded-2xl" />
          ))}
        </View>
        <Skeleton className="mt-6 h-12 w-full rounded-full" />
      </View>
    </View>
  );
}

/** Profile header + recipe grid. */
export function ProfileSkeleton() {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-background" accessibilityLabel="Loading profile" accessibilityRole="progressbar">
      <Skeleton className="w-full rounded-none" style={{ height: 150 + insets.top }} />
      <View className="-mt-12 px-5">
        <Skeleton className="h-24 w-24 rounded-full border-4 border-background" />
        <Skeleton className="mt-4 h-7" width="55%" />
        <Skeleton className="mt-2 h-4" width="35%" />
        <View className="mt-6 flex-row gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 flex-1 rounded-2xl" />
          ))}
        </View>
        <View className="mt-8">
          <RecipeGridSkeleton rows={1} />
        </View>
      </View>
    </View>
  );
}
