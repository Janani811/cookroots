"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bookmark, X } from "lucide-react";
import { useSaved } from "@/lib/saved";
import { VerifyEmailBanner } from "@/components/verify-email-banner";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import { ProfileDropdown } from "@/components/profile-dropdown";
import { ThemeSwitcher } from "@/theme/theme-switcher";
import { LanguageSwitcher } from "@/components/language-switcher";
import { NotificationBell } from "@/components/notification-bell";
import { useTranslation } from "@/lib/i18n/i18n-provider";

function navLinkClass(active: boolean, extra?: string) {
  return cn(
    buttonVariants({ variant: active ? "secondary" : "ghost", size: "sm" }),
    extra
  );
}

export function SiteHeader() {
  const { user, logout, loading } = useAuth();
  const { t } = useTranslation();
  const pathname = usePathname();

  const isMatch = pathname.startsWith("/recipes/match");
  const isBrowse =
    !isMatch &&
    pathname !== "/recipes/new" &&
    (pathname === "/recipes" || pathname.startsWith("/recipes/"));
  const isDashboard = pathname === "/dashboard";
  const isGrocery = pathname.startsWith("/grocery");
  const isSaved = pathname.startsWith("/saved");
  const { targetCollection, setTargetCollection } = useSaved();
  const router = useRouter();

  return (
    <header className="border-b sticky top-0 bg-background/95 backdrop-blur z-10">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 lg:px-12">
        <Link
          href="/"
          className="text-xl font-semibold tracking-tight transition-colors hover:text-primary"
        >
          CookRoots
        </Link>
        <nav className="flex items-center gap-2 sm:gap-3">
          <Link href="/recipes" className={navLinkClass(isBrowse)}>
            {t("header.browse")}
          </Link>
          <Link
            href="/recipes/match"
            className={navLinkClass(isMatch, "hidden sm:inline-flex")}
          >
            {t("header.match")}
          </Link>
          {!loading && user && (
            <Link href="/dashboard" className={navLinkClass(isDashboard)}>
              {t("header.dashboard")}
            </Link>
          )}
          {!loading && user && (
            <Link href="/saved" className={navLinkClass(isSaved)}>
              {t("header.saved")}
            </Link>
          )}
          {!loading && user && (
            <Link
              href="/grocery"
              className={navLinkClass(isGrocery, "hidden sm:inline-flex")}
            >
              {t("header.grocery")}
            </Link>
          )}
          <Link
            href="/recipes/new"
            className={cn(buttonVariants({ size: "sm" }))}
          >
            {t("header.postRecipe")}
          </Link>
          <ThemeSwitcher />
          <LanguageSwitcher />
          <NotificationBell />
          {!loading && user ? (
            <div className="flex items-center gap-4">
              <ProfileDropdown user={user} onLogout={logout} />
            </div>
          ) : (
            !loading && (
              <Link
                href="/login"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                {t("header.logIn")}
              </Link>
            )
          )}
        </nav>
      </div>
      <VerifyEmailBanner />
      {targetCollection && !isSaved && (
        <div className="border-t bg-primary/10">
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-6 py-2 text-sm lg:px-12">
            <Bookmark className="size-4 shrink-0 fill-primary text-primary" />
            <p className="min-w-0 flex-1 truncate">
              {t("saved.addingToBanner", { name: targetCollection.name })}
            </p>
            <button
              type="button"
              onClick={() => router.push("/saved")}
              className={cn(buttonVariants({ size: "sm" }))}
            >
              {t("saved.done")}
            </button>
            <button
              type="button"
              onClick={() => setTargetCollection(null)}
              aria-label={t("common.cancel")}
              className="rounded-md p-1 text-muted-foreground hover:bg-background/60 hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
