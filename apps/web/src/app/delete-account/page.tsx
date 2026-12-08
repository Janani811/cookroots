"use client";

import Link from "next/link";
import { useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CONTACT_EMAIL } from "@/lib/legal";
import { cn } from "@/lib/utils";

const WHAT_IS_DELETED = [
  "Your profile: name, email, photo and profile details",
  "Every recipe you created, with its photos",
  "Your comments, replies, ratings, likes, reactions and “I made it” posts",
  "Saved recipes, collections, grocery lists and notifications",
  "Your sessions and push-notification devices",
];

/**
 * Public account-deletion page (the link Google Play asks for). Signed in:
 * confirm and delete here. Signed out: sign in first, or email us.
 */
export default function DeleteAccountPage() {
  const { user, loading, logout } = useAuth();
  const [confirm, setConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function deleteAccount() {
    setDeleting(true);
    setError("");
    try {
      await api.deleteAccount();
      setDone(true);
      logout();
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't delete your account. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-xl px-5 py-12 sm:py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Account</p>
        <h1 className="mt-2 font-serif text-4xl text-foreground">Delete your CookRoots account</h1>

        {done ? (
          <div role="status" className="mt-8 rounded-xl border border-border bg-card p-6">
            <p className="font-medium text-foreground">Your account has been deleted.</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Thank you for cooking with us. You can create a new account any time.
            </p>
            <Link href="/" className={cn(buttonVariants({ variant: "outline" }), "mt-5")}>
              Back to CookRoots
            </Link>
          </div>
        ) : (
          <>
            <p className="mt-4 text-[15px] leading-7 text-muted-foreground">
              Deleting your account is permanent and happens immediately. This removes:
            </p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] leading-7 text-muted-foreground">
              {WHAT_IS_DELETED.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-muted-foreground">
              In the Android app you can also do this under Profile → Account → Delete account. See our{" "}
              <Link href="/privacy" className="font-medium text-primary underline">
                privacy policy
              </Link>{" "}
              for details.
            </p>

            <div className="mt-8 rounded-xl border border-border bg-card p-6">
              {loading ? (
                <p className="text-sm text-muted-foreground">Checking your sign-in…</p>
              ) : user ? (
                <>
                  <p className="text-sm text-foreground">
                    Signed in as <strong>{user.email}</strong>.
                  </p>
                  <label htmlFor="confirm" className="mt-5 block text-sm font-medium text-foreground">
                    Type DELETE to confirm
                  </label>
                  <Input
                    id="confirm"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    autoComplete="off"
                    autoCapitalize="characters"
                    className="mt-2 h-10"
                  />
                  {error ? (
                    <p role="alert" className="mt-3 text-sm text-destructive">
                      {error}
                    </p>
                  ) : null}
                  <Button
                    variant="destructive"
                    className="mt-5 h-10 w-full"
                    disabled={confirm.trim() !== "DELETE" || deleting}
                    onClick={deleteAccount}
                  >
                    {deleting ? "Deleting…" : "Permanently delete my account"}
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-sm text-foreground">Sign in to the account you want to delete.</p>
                  <Link
                    href="/login?next=/delete-account"
                    className={cn(buttonVariants(), "mt-4 h-10 w-full")}
                  >
                    Sign in to continue
                  </Link>
                  <p className="mt-4 text-sm text-muted-foreground">
                    Can’t sign in? Email{" "}
                    <a href={`mailto:${CONTACT_EMAIL}?subject=Delete%20my%20CookRoots%20account`} className="font-medium text-primary underline">
                      {CONTACT_EMAIL}
                    </a>{" "}
                    from the address on your account and we’ll delete it for you.
                  </p>
                </>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
