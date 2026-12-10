import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Dialog } from "@/components/ui/Dialog";
import { CommentComposer } from "@/components/CommentComposer";
import { EmojiReactions } from "@/components/EmojiReactions";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import type { ReactionSummary } from "@/lib/api";
import { formatRelative } from "@/lib/format";
import { useModeration } from "@/lib/moderation-context";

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
  const moderation = useModeration();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const body = comment.content || comment.text || "";
  const isAuthor = !!manage.currentUserId && comment.user?.id === manage.currentUserId;
  const canDelete = isAuthor || (!!manage.currentUserId && manage.recipeOwnerId === manage.currentUserId);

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
      // The screen shows a toast; keep the editor open so the draft isn't lost.
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete() {
    Dialog.confirm({
      title: "Delete comment",
      message: hasReplies ? "Delete this comment? Its replies will be deleted too." : "Delete this comment?",
      confirmText: "Delete",
      destructive: true,
      onConfirm: () => manage.onDelete(comment.id),
    });
  }

  function openMenu() {
    const author = comment.user;
    Dialog.menu({
      title: "Comment",
      items: [
        ...(isAuthor ? [{ label: "Edit", icon: "create-outline" as const, onPress: startEdit }] : []),
        ...(canDelete ? [{ label: "Delete", icon: "trash-outline" as const, destructive: true, onPress: confirmDelete }] : []),
        ...(!isAuthor ? [{ label: "Report comment", icon: "flag-outline" as const, onPress: () => moderation.report({ type: "comment", id: comment.id }) }] : []),
        ...(!isAuthor && author?.id ? [{ label: `Block ${author.name || "this cook"}`, icon: "ban-outline" as const, destructive: true, onPress: () => moderation.confirmBlock({ id: author.id!, name: author.name }) }] : []),
      ],
    });
  }

  const realName = comment.user?.name || comment.authorName || "Anonymous";
  const displayName = isAuthor ? "You" : realName;
  // Badge other people's view of the recipe creator; redundant next to "You".
  const isRecipeAuthor = !!comment.user?.id && comment.user.id === manage.recipeOwnerId && !isAuthor;
  const openProfile = comment.user?.id ? () => router.push(`/users/${comment.user!.id}`) : undefined;

  return (
    <View className="flex-row gap-3">
      <Pressable onPress={openProfile} disabled={!openProfile} accessibilityRole="button" accessibilityLabel={`${realName}'s profile`}>
        <Avatar uri={comment.user?.profileImage} name={realName} size={isReply ? "xs" : "sm"} />
      </Pressable>

      <View className="flex-1">
        <View className="flex-row items-start justify-between gap-2">
          <View className="flex-1 flex-row flex-wrap items-center gap-x-1.5">
            <Text variant="label" onPress={openProfile}>
              {displayName}
            </Text>
            {isRecipeAuthor ? (
              <View className="rounded-full bg-secondary-soft px-2 py-0.5">
                <Text variant="raw" tone="secondary" className="font-sans-bold text-[10px] leading-[13px]">
                  AUTHOR
                </Text>
              </View>
            ) : null}
            <Text variant="caption" tone="muted">
              {`${formatRelative(comment.createdAt)}${comment.updatedAt ? " · edited" : ""}`}
            </Text>
          </View>
          {/* Signed-in viewers get the menu: edit/delete their own, report/block others'. */}
          {!editing && manage.currentUserId ? (
            <Pressable onPress={openMenu} hitSlop={10} accessibilityRole="button" accessibilityLabel="Comment options">
              <Icon name="ellipsis-horizontal" size={18} color="muted" />
            </Pressable>
          ) : null}
        </View>

        {editing ? (
          <View className="mt-2">
            <Input value={draft} onChangeText={setDraft} multiline maxLength={2000} autoFocus />
            <View className="mt-2 flex-row gap-2">
              <Button size="sm" onPress={saveEdit} loading={saving}>
                Save
              </Button>
              <Button size="sm" variant="ghost" onPress={() => setEditing(false)} disabled={saving}>
                Cancel
              </Button>
            </View>
          </View>
        ) : (
          <Text variant="body" tone="soft" className="mt-1">
            {body}
          </Text>
        )}

        {!editing && (
          <>
            <View className="mt-2 flex-row items-center gap-5">
              <Pressable
                onPress={() => onLike(comment.id, !!comment.likedByViewer)}
                className="flex-row items-center gap-1"
                hitSlop={8}
                accessibilityRole="button"
                accessibilityState={{ selected: !!comment.likedByViewer }}
                accessibilityLabel={`Like comment${comment.likesCount ? `, ${comment.likesCount} likes` : ""}`}
              >
                <Icon name={comment.likedByViewer ? "heart" : "heart-outline"} size={16} color={comment.likedByViewer ? "secondary" : "muted"} />
                {comment.likesCount ? (
                  <Text variant="caption" tone="muted">
                    {String(comment.likesCount)}
                  </Text>
                ) : null}
              </Pressable>
              {onReplyPress && (
                <Pressable onPress={onReplyPress} className="flex-row items-center gap-1" hitSlop={8} accessibilityRole="button">
                  <Icon name="return-down-forward-outline" size={16} color="muted" />
                  <Text variant="caption" tone="muted">
                    Reply
                  </Text>
                </Pressable>
              )}
            </View>
            <EmojiReactions
              reactions={comment.reactions ?? []}
              onToggle={(emoji, reactedByViewer) => onReact(comment.id, emoji, reactedByViewer)}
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

  return (
    <View className="border-b border-line py-5">
      <CommentRow
        comment={comment}
        onLike={onLike}
        onReact={onReact}
        onReplyPress={() => setReplyOpen((v) => !v)}
        manage={manage}
        hasReplies={replies.length > 0}
      />

      {replies.length > 0 && (
        <View className="ml-[18px] mt-4 gap-4 border-l-2 border-line pl-5">
          {[...replies]
            .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
            .map((reply) => (
              <CommentRow key={reply.id} comment={reply} onLike={onLike} onReact={onReact} manage={manage} isReply />
            ))}
        </View>
      )}

      {replyOpen && (
        <View className="ml-12 mt-3">
          <CommentComposer
            compact
            autoFocus
            placeholder="Write a reply…"
            onSubmit={async (text) => {
              await onSubmitReply(comment.id, text);
              setReplyOpen(false);
              return true;
            }}
          />
        </View>
      )}
    </View>
  );
}
