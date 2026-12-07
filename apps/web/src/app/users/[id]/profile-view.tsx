"use client";

import { useEffect, useState } from "react";
import { sizedImage } from "@/lib/images";
import { useParams, useRouter } from "next/navigation";
import { api, type PublicUser } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { SiteHeader } from "@/components/site-header";
import { RecipeCard } from "@/components/recipe-card";
import { RecipeGridSkeleton } from "@/components/skeletons";
import { StatusMessage } from "@/components/status-page";
import { Skeleton } from "@/components/ui/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useTranslation } from "@/lib/i18n/i18n-provider";

export function PublicProfileView() {
  const params = useParams<{ id: string }>();
  const userId = params.id;
  const router = useRouter();
  const { user: viewer } = useAuth();
  const { t } = useTranslation();

  const [profile, setProfile] = useState<PublicUser | null>(null);
  const [recipes, setRecipes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    // Viewing your own public profile is just /profile with extra steps —
    // send people there instead of maintaining two near-identical views.
    if (viewer && viewer.id === userId) {
      router.replace("/profile");
    }
  }, [viewer, userId, router]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);

    Promise.all([
      api.getUserProfile(userId).catch(() => null),
      api.getRecipes({ createdBy: userId }).catch(() => []),
    ]).then(([userResult, recipeResult]) => {
      if (cancelled) return;
      if (!userResult) {
        setNotFound(true);
      } else {
        setProfile(userResult);
        setRecipes(Array.isArray(recipeResult) ? recipeResult : []);
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <main className="mx-auto max-w-5xl px-6 py-10" role="status" aria-busy="true">
          <div className="mb-10 flex items-center gap-5">
            <Skeleton className="size-20 rounded-full" />
            <div className="space-y-3">
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-4 w-64" />
            </div>
          </div>
          <Skeleton className="mb-6 h-6 w-40" />
          <RecipeGridSkeleton count={4} />
        </main>
      </div>
    );
  }

  if (notFound || !profile) {
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <StatusMessage
          emoji="🧑‍🍳"
          title={t("status.userNotFoundTitle")}
          description={t("status.userNotFoundDescription")}
          actions={
            <Link href="/recipes" className={cn(buttonVariants())}>
              {t("status.browseRecipes")}
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-4">
            <div className="h-20 w-20 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-2xl font-bold overflow-hidden shrink-0">
              {profile.profileImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={sizedImage(profile.profileImage, "avatarLarge")}
                  alt={profile.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                profile.name?.charAt(0)?.toUpperCase() || "U"
              )}
            </div>
            <div>
              <h1 className="text-3xl font-bold">{profile.name}</h1>
              {profile.location && (
                <p className="text-muted-foreground">{profile.location}</p>
              )}
            </div>
          </div>
          <a
            href={`cookroots://users/${userId}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "sm:hidden")}
          >
            Open in app
          </a>
        </div>

        <div className="bg-card border rounded-xl shadow-sm p-6 text-card-foreground mb-8 space-y-4">
          {profile.bio && <p>{profile.bio}</p>}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-y-3 text-sm">
            <div>
              <p className="text-muted-foreground font-medium mb-1">{t("profile.website")}</p>
              <p>
                {profile.website ? (
                  <a
                    href={profile.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    {profile.website}
                  </a>
                ) : (
                  <span className="italic text-muted-foreground">{t("profile.notProvided")}</span>
                )}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground font-medium mb-1">{t("profile.instagram")}</p>
              <p>
                {profile.instagram ? (
                  `@${profile.instagram}`
                ) : (
                  <span className="italic text-muted-foreground">{t("profile.notProvided")}</span>
                )}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground font-medium mb-1">
                {t("profile.dietaryPreferences")}
              </p>
              <p>
                {profile.dietaryPreferences?.length ? (
                  <span className="flex flex-wrap gap-1.5 mt-1">
                    {profile.dietaryPreferences.map((pref) => (
                      <span
                        key={pref}
                        className="px-2.5 py-1 bg-secondary text-secondary-foreground rounded-full text-xs font-medium"
                      >
                        {pref}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="italic text-muted-foreground">{t("profile.none")}</span>
                )}
              </p>
            </div>
          </div>
        </div>

        <h2 className="text-xl font-bold mb-4">
          {t("publicProfile.recipesBy", { name: profile.name })}
        </h2>
        {recipes.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            {t("publicProfile.noRecipes")}
          </p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {recipes.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
