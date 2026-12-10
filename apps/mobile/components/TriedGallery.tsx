import { router } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { Dialog } from "@/components/ui/Dialog";
import { Photo } from "@/components/ui/Photo";
import { Avatar } from "@/components/ui/Avatar";
import { Icon } from "@/components/ui/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Text } from "@/components/ui/Text";
import type { TriedPost } from "@/lib/api";
import { formatRelative } from "@/lib/format";
import { useModeration } from "@/lib/moderation-context";

/** "Cooked by the community" strip: photos and notes from people who made it. */
export function TriedGallery({
  posts,
  currentUserId,
  onDelete,
  onAdd,
  hasOwnPost,
}: {
  posts: TriedPost[];
  currentUserId?: string;
  onDelete: (postId: string) => void;
  /** Opens the "I made this" sheet. */
  onAdd?: () => void;
  hasOwnPost?: boolean;
}) {
  const moderation = useModeration();
  // Posts by people you blocked are hidden straight away (the API filters them too).
  const visible = posts.filter((p) => !moderation.isBlocked(p.user.id));

  function openPostMenu(post: TriedPost) {
    Dialog.menu({
      title: "Post",
      items: [
        { label: "Report post", icon: "flag-outline", onPress: () => moderation.report({ type: "tried_post", id: post.id }) },
        { label: `Block ${post.user.name || "this cook"}`, icon: "ban-outline", destructive: true, onPress: () => moderation.confirmBlock({ id: post.user.id, name: post.user.name }) },
      ],
    });
  }

  function confirmDelete(postId: string) {
    Dialog.confirm({
      title: "Delete post",
      message: "Delete your tried-it post?",
      confirmText: "Delete",
      destructive: true,
      onConfirm: () => onDelete(postId),
    });
  }

  return (
    <View>
      <SectionHeader
        kicker="Cooked by the community"
        title={visible.length ? `${visible.length} ${visible.length === 1 ? "cook" : "cooks"} made this` : "Made this?"}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="-mx-5 mt-4"
        contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}
      >
        {onAdd ? (
          <PressableScale
            onPress={onAdd}
            accessibilityRole="button"
            accessibilityLabel={hasOwnPost ? "Edit your tried-it post" : "Share your version"}
            className="w-40 items-center justify-center rounded-card border border-dashed border-line-strong px-4"
            style={{ minHeight: 200 }}
          >
            <View className="h-12 w-12 items-center justify-center rounded-full bg-secondary-soft">
              <Icon name={hasOwnPost ? "create-outline" : "camera-outline"} size={22} color="secondary" />
            </View>
            <Text variant="label" className="mt-3 text-center">
              {hasOwnPost ? "Edit your post" : "Share your version"}
            </Text>
            <Text variant="caption" tone="muted" className="mt-1 text-center">
              {hasOwnPost ? "Update your photo or notes" : "A photo, a rating, a tip"}
            </Text>
          </PressableScale>
        ) : null}

        {visible.map((post) => {
          const mine = post.user.id === currentUserId;
          return (
            <View key={post.id} className="w-56 overflow-hidden rounded-card bg-surface">
              {post.imageUrl ? (
                <Photo uri={post.imageUrl} preset="gallery" className="h-40 w-full" />
              ) : (
                <View className="h-20 items-center justify-center bg-primary-soft">
                  <Icon name="restaurant-outline" size={26} color="primary" />
                </View>
              )}
              <View className="gap-1.5 p-3.5">
                <View className="flex-row items-center gap-2">
                  <Pressable
                    className="flex-1 flex-row items-center gap-2"
                    onPress={() => router.push(`/users/${post.user.id}`)}
                    accessibilityRole="button"
                  >
                    <Avatar uri={post.user.profileImage} name={post.user.name} size="xs" />
                    <View className="flex-1">
                      <Text variant="label" numberOfLines={1} className="text-[13px] leading-[17px]">
                        {mine ? "You" : post.user.name || "Anonymous"}
                      </Text>
                      <Text variant="caption" tone="muted" className="text-[11px]">
                        {formatRelative(post.createdAt)}
                      </Text>
                    </View>
                  </Pressable>
                  {mine ? (
                    <Pressable onPress={() => confirmDelete(post.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Delete your post">
                      <Icon name="trash-outline" size={17} color="muted" />
                    </Pressable>
                  ) : currentUserId ? (
                    <Pressable onPress={() => openPostMenu(post)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Post options">
                      <Icon name="ellipsis-horizontal" size={17} color="muted" />
                    </Pressable>
                  ) : null}
                </View>
                {post.rating ? (
                  <View className="flex-row gap-0.5" accessibilityLabel={`${post.rating} out of 5 stars`}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Icon key={s} name={s <= (post.rating ?? 0) ? "star" : "star-outline"} size={12} color={s <= (post.rating ?? 0) ? "accent" : "lineStrong"} />
                    ))}
                  </View>
                ) : null}
                {post.comment ? (
                  <Text variant="bodySm" tone="soft" numberOfLines={3}>
                    {post.comment}
                  </Text>
                ) : null}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}
