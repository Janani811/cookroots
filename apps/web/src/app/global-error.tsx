"use client";

import "./globals.css";
import { StatusMessage } from "@/components/status-page";

/**
 * Last-resort boundary for errors in the root layout itself. It replaces the
 * whole document and renders outside every provider, so text is plain English.
 */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body className="bg-background text-foreground">
        <StatusMessage
          emoji="🥘"
          title="Something went wrong"
          description="CookRoots hit an unexpected problem. Please try again in a moment."
          actions={
            <>
              <button
                onClick={reset}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                Try again
              </button>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- full reload is intended here */}
              <a href="/" className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted">
                Go home
              </a>
            </>
          }
        />
      </body>
    </html>
  );
}
