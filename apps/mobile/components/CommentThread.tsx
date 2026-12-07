import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import { router } from "expo-router";
import { Alert, Image, Pressable, Text, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { EmojiReactions } from "@/components/EmojiReactions";
import { EmojiPickerButton } from "@/components/EmojiPickerButton";
import type { ReactionSummary } from "@/lib/api";

export type CommentData = {
  id: string;
  parentCommentId?: string | null;
  text?: string;
  content?: string;
  createdAt: string;
  updatedAt?: string | null;
  authorName?: string;
  user?: { id?: string; name?: string; profileImage?: string | null };
  likesCount?: number;
  likedByViewer?: boolean;
  reactions?: ReactionSummary[];
};

/** Who is viewing, and what to do when they edit/delete a comment. */
export type CommentManageProps = {
  currentUserId?: string;
  /** The recipe owner may delete (not edit) any comment on their recipe. */
  recipeOwnerId?: string;
  onEdit: (commentId: string, content: string) => Promise<void>;
  onDelete: (commentId: string) => void;
};

/** "now", "5m", "3h", "2d", then a short date like "26 Aug". */
function formatRelative(iso: string): string {
  const date = new Date(iso);
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 7 * 86400) return `${Math.floor(seconds / 86400)}d ago`;
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year:
      date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
}

function CommentRow({
  comment,
  onLike,
  onReact,
  onReplyPress,
  manage,
  hasReplies = false,
  isReply = false,
}: {
  comment: CommentData;
  onLike: (commentId: string, liked: boolean) => void;
  onReact: (commentId: string, emoji: string, reactedByViewer: boolean) => void;
  onReplyPress?: () => void;
  manage: CommentManageProps;
  hasReplies?: boolean;
  isReply?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const body = comment.content || comment.text || "";
  const isAuthor =
    !!manage.currentUserId && comment.user?.id === manage.currentUserId;
  const canDelete =
    isAuthor ||
    (!!manage.currentUserId && manage.recipeOwnerId === manage.currentUserId);

  function startEdit() {
    setDraft(body);
    setEditing(true);
  }

  async function saveEdit() {
    const next = draft.trim();
    if (!next) return;
    if (next === body) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      await manage.onEdit(comment.id, next);
      setEditing(false);
    } catch {
      // The screen shows an alert; keep the editor open so the draft isn't lost.
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete() {
    Alert.alert(
      "Delete comment",
      hasReplies
        ? "Delete this comment? Its replies will be deleted too."
        : "Delete this comment?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => manage.onDelete(comment.id),
        },
      ],
    );
  }

  function openMenu() {
    Alert.alert("Comment", undefined, [
      ...(isAuthor ? [{ text: "Edit", onPress: startEdit }] : []),
      ...(canDelete
        ? [
            {
              text: "Delete",
              style: "destructive" as const,
              onPress: confirmDelete,
            },
          ]
        : []),
      { text: "Cancel", style: "cancel" as const },
    ]);
  }

  const realName = comment.user?.name || comment.authorName || "Anonymous";
  const displayName = isAuthor ? "You" : realName;
  // Badge other people's view of the recipe creator; redundant next to "You".
  const isRecipeAuthor =
    !!comment.user?.id && comment.user.id === manage.recipeOwnerId && !isAuthor;
  const avatarSize = isReply ? "h-7 w-7" : "h-9 w-9";

  return (
    <View className="flex-row gap-3">
      {comment.user?.profileImage ? (
        <Image
          source={{ uri: comment.user.profileImage }}
          className={`${avatarSize} rounded-full`}
        />
      ) : (
        <View
          className={`${avatarSize} items-center justify-center rounded-full bg-primary-100 dark:bg-primary-900`}
        >
          <Text className="text-sm font-semibold text-primary-700 dark:text-primary-200">
            {realName.trim().charAt(0).toUpperCase() || "?"}
          </Text>
        </View>
      )}

      <View className="flex-1">
        <View className="flex-row items-start justify-between gap-2">
          <View className="flex-1 flex-row flex-wrap items-center gap-x-1.5">
            {comment.user?.id ? (
              <Pressable
                onPress={() => router.push(`/users/${comment.user!.id}`)}
              >
                <Text className="font-semibold text-neutral-900 dark:text-neutral-50">
                  {displayName}
                </Text>
              </Pressable>
            ) : (
              <Text className="font-semibold text-neutral-900 dark:text-neutral-50">
                {displayName}
              </Text>
            )}
            {isRecipeAuthor ? (
              <View className="rounded border border-primary-300 dark:border-primary-700 px-1">
                <Text className="text-[11px] font-medium text-primary-700 dark:text-primary-300">
                  Author
                </Text>
              </View>
            ) : null}
            <Text className="text-xs text-neutral-500 dark:text-neutral-400">
              · {formatRelative(comment.createdAt)}
              {comment.updatedAt ? " (edited)" : ""}
            </Text>
          </View>
          {!editing && (isAuthor || canDelete) ? (
            <Pressable
              onPress={openMenu}
              hitSlop={10}
              accessibilityLabel="Comment options"
            >
              <MaterialCommunityIcons
                name="dots-horizontal"
                size={18}
                color="#9CA3AF"
              />
            </Pressable>
          ) : null}
        </View>

        {editing ? (
          <View className="mt-2">
            <Input
              value={draft}
              onChangeText={setDraft}
              multiline
              maxLength={2000}
              autoFocus
            />
            <View className="mt-2 flex-row gap-2">
              <Button
                size="sm"
                fullWidth={false}
                onPress={saveEdit}
                loading={saving}
              >
                Save
              </Button>
              <Button
                size="sm"
                variant="outline"
                fullWidth={false}
                onPress={() => setEditing(false)}
                disabled={saving}
              >
                Cancel
              </Button>
            </View>
          </View>
        ) : (
          <Text className="mt-0.5 text-sm text-neutral-800 dark:text-neutral-200">
            {body}
          </Text>
        )}

        {!editing && (
          <>
            <View className="mt-2 flex-row flex-wrap items-center gap-4">
              <Pressable
                onPress={() => onLike(comment.id, !!comment.likedByViewer)}
                className="flex-row items-center gap-1"
                hitSlop={6}
              >
                <MaterialCommunityIcons
                  name={comment.likedByViewer ? "heart" : "heart-outline"}
                  size={15}
                  color={comment.likedByViewer ? "#EF4444" : "#9CA3AF"}
                />
                {comment.likesCount ? (
                  <Text className="text-xs text-neutral-500 dark:text-neutral-400">
                    {comment.likesCount}
                  </Text>
                ) : null}
              </Pressable>
              {onReplyPress && (
                <Pressable
                  onPress={onReplyPress}
                  className="flex-row items-center gap-1"
                  hitSlop={6}
                >
                  <MaterialCommunityIcons
                    name="comment-outline"
                    size={15}
                    color="#9CA3AF"
                  />
                  <Text className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                    Reply
                  </Text>
                </Pressable>
              )}
            </View>
            <EmojiReactions
              reactions={comment.reactions ?? []}
              onToggle={(emoji, reactedByViewer) =>
                onReact(comment.id, emoji, reactedByViewer)
              }
            />
          </>
        )}
      </View>
    </View>
  );
}

export function CommentThread({
  comment,
  replies,
  onLike,
  onReact,
  onSubmitReply,
  manage,
}: {
  comment: CommentData;
  replies: CommentData[];
  onLike: (commentId: string, liked: boolean) => void;
  onReact: (commentId: string, emoji: string, reactedByViewer: boolean) => void;
  onSubmitReply: (parentId: string, text: string) => Promise<void>;
  manage: CommentManageProps;
}) {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    if (!replyText.trim()) return;
    setSubmitting(true);
    try {
      await onSubmitReply(comment.id, replyText.trim());
      setReplyText("");
      setReplyOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View className="mt-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4">
      <CommentRow
        comment={comment}
        onLike={onLike}
        onReact={onReact}
        onReplyPress={() => setReplyOpen((v) => !v)}
        manage={manage}
        hasReplies={replies.length > 0}
      />

      {replyOpen && (
        <View className="ml-4 mt-3">
          <View>
            <Input
              placeholder="Write a reply..."
              value={replyText}
              onChangeText={setReplyText}
              className="pr-12"
            />
            <View className="absolute bottom-2 right-2">
              <EmojiPickerButton
                onSelect={(emoji) => setReplyText((prev) => prev + emoji)}
              />
            </View>
          </View>
          <Button
            className="mt-2"
            size="sm"
            fullWidth={false}
            onPress={handleSubmit}
            loading={submitting}
          >
            Post Reply
          </Button>
        </View>
      )}

      {replies.length > 0 && (
        <View className="ml-4 mt-3 gap-3 border-l border-neutral-200 dark:border-neutral-800 pl-3">
          {[...replies]
            .sort(
              (a, b) =>
                new Date(a.createdAt).getTime() -
                new Date(b.createdAt).getTime(),
            )
            .map((reply) => (
              <CommentRow
                key={reply.id}
                comment={reply}
                onLike={onLike}
                onReact={onReact}
                manage={manage}
                isReply
              />
            ))}
        </View>
      )}
    </View>
  );
}
