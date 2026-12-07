"use client";

import { useEffect, useRef, useState } from "react";
import { sizedImage } from "@/lib/images";
import Link from "next/link";
import { Heart, MessageCircle, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmojiReactions } from "@/components/emoji-reactions";
import { EmojiPickerButton } from "@/components/emoji-picker-button";
import { cn } from "@/lib/utils";
import type { ReactionSummary } from "@/lib/api";

export type CommentData = {
  id: string;
  parentCommentId?: string | null;
  text?: string;
  content?: string;
  createdAt: string;
  updatedAt?: string | null;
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
  onDelete: (commentId: string, hasReplies: boolean) => void;
};

type T = (key: string, vars?: Record<string, string | number>) => string;

/** "just now", "5m ago", "3h ago", "2d ago", then a short date. */
function formatRelative(iso: string): string {
  const date = new Date(iso);
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto", style: "narrow" });
  if (seconds < 60) return rtf.format(0, "second");
  if (seconds < 3600) return rtf.format(-Math.floor(seconds / 60), "minute");
  if (seconds < 86400) return rtf.format(-Math.floor(seconds / 3600), "hour");
  if (seconds < 7 * 86400) return rtf.format(-Math.floor(seconds / 86400), "day");
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
}

function Avatar({ name, image, small }: { name: string; image?: string | null; small?: boolean }) {
  const size = small ? "h-7 w-7 text-xs" : "h-9 w-9 text-sm";
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={sizedImage(image, "avatar")} alt="" className={cn(size, "shrink-0 rounded-full object-cover")} />;
  }
  return (
    <div
      aria-hidden
      className={cn(
        size,
        "flex shrink-0 items-center justify-center rounded-full bg-primary/15 font-semibold text-primary"
      )}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </div>
  );
}

/** Small "⋯" menu holding Edit / Delete so they don't clutter the action row. */
function CommentMenu({
  canEdit,
  canDelete,
  onEdit,
  onDelete,
  t,
}: {
  canEdit: boolean;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
  t: T;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function close(e: MouseEvent | KeyboardEvent) {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t("recipeDetail.commentOptions")}
        aria-expanded={open}
        className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1 w-36 overflow-hidden rounded-md border bg-popover py-1 text-sm shadow-md"
        >
          {canEdit && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onEdit();
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-muted"
            >
              <Pencil className="h-3.5 w-3.5" />
              {t("recipeDetail.editComment")}
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onDelete();
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-destructive hover:bg-muted"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t("recipeDetail.deleteComment")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function CommentRow({
  comment,
  isLoggedIn,
  onLike,
  onReact,
  onReplyClick,
  manage,
  hasReplies = false,
  isReply = false,
  t,
}: {
  comment: CommentData;
  isLoggedIn: boolean;
  onLike: (commentId: string, liked: boolean) => void;
  onReact: (commentId: string, emoji: string, reactedByViewer: boolean) => void;
  onReplyClick?: () => void;
  manage: CommentManageProps;
  hasReplies?: boolean;
  isReply?: boolean;
  t: T;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const body = comment.text || comment.content || "";
  const authorId = comment.user?.id;
  const isMine = !!manage.currentUserId && authorId === manage.currentUserId;
  // Badge other people's view of the recipe creator; redundant next to "You".
  const isRecipeAuthor = !!authorId && authorId === manage.recipeOwnerId && !isMine;
  const canDelete =
    isMine || (!!manage.currentUserId && manage.recipeOwnerId === manage.currentUserId);
  const realName = comment.user?.name || t("recipeDetail.anonymous");
  const displayName = isMine ? t("recipeDetail.you") : realName;

  function startEdit() {
    setDraft(body);
    setEditing(true);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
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
      // The page shows a toast; keep the editor open so the draft isn't lost.
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex gap-3">
      <Avatar name={realName} image={comment.user?.profileImage} small={isReply} />

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-sm leading-6">
            {authorId ? (
              <Link href={`/users/${authorId}`} className="font-semibold hover:underline">
                {displayName}
              </Link>
            ) : (
              <span className="font-semibold">{displayName}</span>
            )}
            {isRecipeAuthor && (
              <span className="rounded border border-primary/30 px-1 text-[11px] font-medium leading-4 text-primary">
                {t("recipeDetail.authorBadge")}
              </span>
            )}
            <span className="text-muted-foreground" aria-hidden>
              ·
            </span>
            <time
              dateTime={comment.createdAt}
              title={new Date(comment.createdAt).toLocaleString()}
              className="text-muted-foreground"
            >
              {formatRelative(comment.createdAt)}
            </time>
            {comment.updatedAt && (
              <span className="text-xs text-muted-foreground">({t("recipeDetail.edited")})</span>
            )}
          </div>

          {!editing && (isMine || canDelete) && (
            <CommentMenu
              canEdit={isMine}
              canDelete={canDelete}
              onEdit={startEdit}
              onDelete={() => manage.onDelete(comment.id, hasReplies)}
              t={t}
            />
          )}
        </div>

        {editing ? (
          <form onSubmit={saveEdit} className="mt-1 space-y-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={2000}
              autoFocus
              className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={saving || !draft.trim()}>
                {saving ? t("recipeDetail.saving") : t("common.save")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={saving}
                onClick={() => setEditing(false)}
              >
                {t("common.cancel")}
              </Button>
            </div>
          </form>
        ) : (
          <>
            <p className="mt-0.5 whitespace-pre-wrap break-words text-sm">{body}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => onLike(comment.id, !!comment.likedByViewer)}
                aria-pressed={!!comment.likedByViewer}
                aria-label={t("recipeDetail.likeComment")}
                className={cn(
                  "flex items-center gap-1 rounded-md px-1.5 py-1 text-xs hover:bg-muted",
                  comment.likedByViewer ? "text-destructive" : "text-muted-foreground"
                )}
              >
                <Heart className={cn("h-3.5 w-3.5", comment.likedByViewer && "fill-current")} />
                {comment.likesCount ? <span>{comment.likesCount}</span> : null}
              </button>
              {onReplyClick && (
                <button
                  type="button"
                  disabled={!isLoggedIn}
                  onClick={onReplyClick}
                  className="flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  {t("recipeDetail.reply")}
                </button>
              )}
              <EmojiReactions
                reactions={comment.reactions ?? []}
                onToggle={(emoji, reactedByViewer) => onReact(comment.id, emoji, reactedByViewer)}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function CommentThread({
  comment,
  replies,
  isLoggedIn,
  onLike,
  onReact,
  onSubmitReply,
  manage,
  t,
}: {
  comment: CommentData;
  replies: CommentData[];
  isLoggedIn: boolean;
  onLike: (commentId: string, liked: boolean) => void;
  onReact: (commentId: string, emoji: string, reactedByViewer: boolean) => void;
  onSubmitReply: (parentId: string, text: string) => Promise<void>;
  manage: CommentManageProps;
  t: T;
}) {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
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

  // Replies come newest-first from the API; read them oldest-first like a conversation.
  const orderedReplies = [...replies].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  return (
    <div className="border-t pt-4 first:border-t-0 first:pt-0">
      <CommentRow
        comment={comment}
        isLoggedIn={isLoggedIn}
        onLike={onLike}
        onReact={onReact}
        onReplyClick={() => setReplyOpen((v) => !v)}
        manage={manage}
        hasReplies={replies.length > 0}
        t={t}
      />

      {(orderedReplies.length > 0 || replyOpen) && (
        <div className="ml-[18px] mt-3 space-y-3 border-l-2 border-muted pl-5">
          {orderedReplies.map((reply) => (
            <CommentRow
              key={reply.id}
              comment={reply}
              isLoggedIn={isLoggedIn}
              onLike={onLike}
              onReact={onReact}
              manage={manage}
              isReply
              t={t}
            />
          ))}

          {replyOpen && (
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={t("recipeDetail.replyPlaceholder")}
                autoFocus
                className="flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              />
              <EmojiPickerButton onSelect={(emoji) => setReplyText((prev) => prev + emoji)} />
              <Button type="submit" size="sm" disabled={submitting || !replyText.trim()}>
                {t("recipeDetail.postReply")}
              </Button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
