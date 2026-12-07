"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";
import { StatusMessage } from "@/components/status-page";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useTranslation } from "@/lib/i18n/i18n-provider";
import { cn } from "@/lib/utils";

/** Landing page for the link in the verification email. */
function VerifyEmail() {
  const token = useSearchParams().get("token") ?? "";
  const { user, refreshUser } = useAuth();
  const { t } = useTranslation();
  const [state, setState] = useState<"verifying" | "done" | "failed">(
    token ? "verifying" : "failed"
  );
  const [error, setError] = useState("");
  // React strict mode runs effects twice in dev; a token works only once.
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    api
      .verifyEmail(token)
      .then(() => {
        setState("done");
        // If this browser is signed in, drop the "verify your email" banner now.
        if (user) refreshUser().catch(() => {});
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "");
        setState("failed");
      });
  }, [token]);

  if (state === "verifying") {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4" role="status">
        <Skeleton className="size-24 rounded-full" />
        <p className="text-muted-foreground">{t("verifyEmail.verifying")}</p>
      </div>
    );
  }

  if (state === "done") {
    return (
      <StatusMessage
        emoji="✅"
        title={t("verifyEmail.successTitle")}
        description={t("verifyEmail.successDescription")}
        actions={
          <>
            <Link href="/recipes/new" className={cn(buttonVariants())}>
              {t("verifyEmail.shareRecipe")}
            </Link>
            <Link href="/recipes" className={cn(buttonVariants({ variant: "outline" }))}>
              {t("status.browseRecipes")}
            </Link>
          </>
        }
      />
    );
  }

  return (
    <StatusMessage
      emoji="✉️"
      title={t("verifyEmail.failedTitle")}
      description={error || t("verifyEmail.failedDescription")}
      actions={
        <Link href={user ? "/profile" : "/login"} className={cn(buttonVariants())}>
          {user ? t("verifyEmail.requestNewLink") : t("verifyEmail.logInToResend")}
        </Link>
      }
    />
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <Suspense fallback={null}>
        <VerifyEmail />
      </Suspense>
    </div>
  );
}
