import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Alert, Image, Pressable, ScrollView, Text, View } from "react-native";
import type { TriedPost } from "@/lib/api";

/** Horizontal "Who tried it" strip on the recipe detail screen. */
export function TriedGallery({
  posts,
  currentUserId,
  onDelete,
}: {
  posts: TriedPost[];
  currentUserId?: string;
  onDelete: (postId: string) => void;
}) {
  function confirmDelete(postId: string) {
    Alert.alert("Delete post", "Delete your tried-it post?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => onDelete(postId) },
    ]);
  }

  return (
    <View className="mt-6">
      <Text className="text-lg font-semibold text-neutral-900 dark:text-neutral-50">
        Who tried it ({posts.length})
      </Text>
      {posts.length === 0 ? (
        <Text className="mt-3 text-neutral-500 dark:text-neutral-400">
          No one has tried this yet. Be the first!
        </Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-3" contentContainerStyle={{ gap: 12 }}>
          {posts.map((post) => (
            <View
              key={post.id}
              className="w-56 overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900"
            >
              {post.imageUrl ? (
                <Image source={{ uri: post.imageUrl }} className="h-40 w-full" resizeMode="cover" />
              ) : null}
              <View className="gap-1 p-3">
                <View className="flex-row items-start justify-between gap-2">
                  <Pressable className="flex-1" onPress={() => router.push(`/users/${post.user.id}`)}>
                    <Text numberOfLines={1} className="font-semibold text-neutral-900 dark:text-neutral-50">
                      {post.user.id === currentUserId ? "You" : post.user.name || "Anonymous"}
                    </Text>
                    <Text className="text-xs text-neutral-500 dark:text-neutral-400">
                      {new Date(post.createdAt).toLocaleDateString()}
                    </Text>
                  </Pressable>
                  {post.user.id === currentUserId && (
                    <Pressable
                      onPress={() => confirmDelete(post.id)}
                      hitSlop={8}
                      accessibilityLabel="Delete your post"
                    >
                      <MaterialCommunityIcons name="trash-can-outline" size={18} color="#9CA3AF" />
                    </Pressable>
                  )}
                </View>
                {post.rating ? (
                  <Text className="text-sm text-amber-500">
                    {"★".repeat(post.rating)}
                    <Text className="text-neutral-300 dark:text-neutral-600">{"★".repeat(5 - post.rating)}</Text>
                  </Text>
                ) : null}
                {post.comment ? (
                  <Text numberOfLines={3} className="text-sm text-neutral-600 dark:text-neutral-400">
                    {post.comment}
                  </Text>
                ) : null}
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
