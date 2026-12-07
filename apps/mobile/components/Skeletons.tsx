import { View } from "react-native";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { Skeleton } from "@/components/ui/Skeleton";

/** Same shape as <RecipeListItem>: cover, title, description, badges. */
export function RecipeListItemSkeleton() {
  return (
    <View className="mb-3 overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
      <Skeleton className="h-36 w-full rounded-none" />
      <View className="gap-2 p-4">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-2/3" />
        <View className="mt-1 flex-row gap-2">
          <Skeleton className="h-5 w-14 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </View>
      </View>
    </View>
  );
}

export function RecipeListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <View accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: count }, (_, i) => (
        <RecipeListItemSkeleton key={i} />
      ))}
    </View>
  );
}

/** Rows for simple lists (grocery lists, notifications). */
export function RowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <View className="gap-3" accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: rows }, (_, i) => (
        <View
          key={i}
          className="flex-row items-center gap-3 rounded-xl border border-neutral-200 dark:border-neutral-800 p-4"
        >
          <Skeleton className="h-10 w-10 rounded-full" />
          <View className="flex-1 gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Full-screen placeholder matching the recipe detail layout. */
export function RecipeDetailSkeleton() {
  return (
    <ScreenContainer scrollEnabled={false}>
      <Skeleton className="mb-5 h-52 w-full rounded-2xl" />
      <Skeleton className="mb-3 h-7 w-3/4" />
      <Skeleton className="mb-2 h-4 w-full" />
      <Skeleton className="mb-5 h-4 w-2/3" />
      <View className="mb-5 flex-row gap-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-16 flex-1 rounded-xl" />
        ))}
      </View>
      <View className="mb-6 flex-row gap-2">
        <Skeleton className="h-9 flex-1 rounded-lg" />
        <Skeleton className="h-9 flex-1 rounded-lg" />
      </View>
      <Skeleton className="mb-3 h-6 w-32" />
      {[90, 75, 82, 60].map((w) => (
        <Skeleton key={w} className="mb-2.5 h-4" style={{ width: `${w}%` }} />
      ))}
    </ScreenContainer>
  );
}

/** Avatar + name + recipe list, for public profiles. */
export function ProfileSkeleton() {
  return (
    <ScreenContainer scrollEnabled={false}>
      <View className="mb-6 flex-row items-center gap-4">
        <Skeleton className="h-16 w-16 rounded-full" />
        <View className="flex-1 gap-2">
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-4 w-2/3" />
        </View>
      </View>
      <Skeleton className="mb-4 h-6 w-40" />
      <RecipeListSkeleton count={2} />
    </ScreenContainer>
  );
}
