"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";
import { StatusMessage } from "@/components/status-page";
import { useTranslation } from "@/lib/i18n/i18n-provider";
import { cn } from "@/lib/utils";

export default function NotFound() {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <StatusMessage
        emoji="🍳"
        code="404"
        title={t("status.notFoundTitle")}
        description={t("status.notFoundDescription")}
        actions={
          <>
            <Link href="/recipes" className={cn(buttonVariants())}>
              {t("status.browseRecipes")}
            </Link>
            <Link href="/" className={cn(buttonVariants({ variant: "outline" }))}>
              {t("status.goHome")}
            </Link>
          </>
        }
      />
    </div>
  );
}
