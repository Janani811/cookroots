"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { MailWarning } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useTranslation } from "@/lib/i18n/i18n-provider";

/** Reminder for signed-in users who haven't clicked their verification link. */
export function VerifyEmailBanner() {
  const { user, refreshUser } = useAuth();
  const { t } = useTranslation();
  const pathname = usePathname();
  const [sending, setSending] = useState(false);
  const [devLink, setDevLink] = useState<string | null>(null);

  // `emailVerified` is undefined for older cached user objects; only show on an explicit false.
  if (!user || user.emailVerified !== false || pathname.startsWith("/verify-email")) return null;

  async function resend() {
    setSending(true);
    try {
      const res = await api.resendVerification();
      if (res.alreadyVerified) {
        await refreshUser();
        return;
      }
      toast.success(res.message);
      // Local dev without SMTP: show the link so it can be clicked.
      if (res.devVerifyUrl) setDevLink(res.devVerifyUrl);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("verifyEmail.resendFailed"));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="border-t bg-amber-50 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-6 py-2 text-sm lg:px-12">
        <MailWarning className="size-4 shrink-0" />
        <p className="min-w-0 flex-1">
          {t("verifyEmail.bannerText", { email: user.email })}
        </p>
        {devLink ? (
          <a href={devLink} className="font-medium underline underline-offset-2">
            {t("verifyEmail.openDevLink")}
          </a>
        ) : (
          <button
            type="button"
            onClick={resend}
            disabled={sending}
            className="font-medium underline underline-offset-2 disabled:opacity-60"
          >
            {sending ? t("verifyEmail.sending") : t("verifyEmail.resend")}
          </button>
        )}
      </div>
    </div>
  );
}
