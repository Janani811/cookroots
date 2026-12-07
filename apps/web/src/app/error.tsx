"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";
import { StatusMessage } from "@/components/status-page";
import { useTranslation } from "@/lib/i18n/i18n-provider";
import { cn } from "@/lib/utils";

/** Catches render errors in any page below the root layout. */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useTranslation();

  useEffect(() => {
    // Hook point for error monitoring (e.g. Sentry) later.
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <StatusMessage
        emoji="🥘"
        title={t("status.errorTitle")}
        description={t("status.errorDescription")}
        actions={
          <>
            <Button onClick={reset}>{t("status.tryAgain")}</Button>
            <Link href="/" className={cn(buttonVariants({ variant: "outline" }))}>
              {t("status.goHome")}
            </Link>
          </>
        }
      />
      {error.digest && (
        <p className="pb-8 text-center text-xs text-muted-foreground">
          {t("status.errorReference", { id: error.digest })}
        </p>
      )}
    </div>
  );
}
