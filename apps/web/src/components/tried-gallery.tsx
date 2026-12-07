"use client";

import Link from "next/link";
import { sizedImage } from "@/lib/images";
import { Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { TriedPost } from "@/lib/api";

/** "Who tried it" section on the recipe detail page. */
export function TriedGallery({
  posts,
  currentUserId,
  onDelete,
  t,
}: {
  posts: TriedPost[];
  currentUserId?: string;
  onDelete: (postId: string) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("recipeDetail.triedGalleryTitle", { count: posts.length })}</CardTitle>
      </CardHeader>
      <CardContent>
        {posts.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("recipeDetail.triedGalleryEmpty")}</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {posts.map((post) => (
              <div key={post.id} className="overflow-hidden rounded-lg border">
                {post.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={sizedImage(post.imageUrl, "gallery")}
                    alt={t("recipeDetail.triedPhotoAlt", {
                      name: post.user.name || t("recipeDetail.anonymous"),
                    })}
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover"
                  />
                )}
                <div className="space-y-1 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/users/${post.user.id}`}
                        className="block truncate text-sm font-semibold hover:underline"
                      >
                        {post.user.id === currentUserId
                          ? t("recipeDetail.you")
                          : post.user.name || t("recipeDetail.anonymous")}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {new Date(post.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    {post.user.id === currentUserId && (
                      <button
                        type="button"
                        onClick={() => onDelete(post.id)}
                        aria-label={t("recipeDetail.deleteTriedPost")}
                        title={t("recipeDetail.deleteTriedPost")}
                        className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  {post.rating ? (
                    <p className="text-sm" aria-label={`${post.rating}/5`}>
                      {"★".repeat(post.rating)}
                      <span className="text-muted-foreground">{"★".repeat(5 - post.rating)}</span>
                    </p>
                  ) : null}
                  {post.comment && <p className="text-sm">{post.comment}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
