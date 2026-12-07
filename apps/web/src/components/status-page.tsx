import type { ReactNode } from "react";

/**
 * Friendly full-area message used for 404s, crashes and "recipe not found".
 * Kept dependency-free (no i18n/auth hooks) so it also works in global-error,
 * which renders outside the app's providers.
 */
export function StatusMessage({
  emoji,
  code,
  title,
  description,
  actions,
}: {
  emoji: string;
  code?: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-6 flex size-24 items-center justify-center rounded-full bg-primary/10 text-5xl">
        <span aria-hidden>{emoji}</span>
      </div>
      {code && (
        <p className="mb-2 text-sm font-semibold tracking-widest text-primary">{code}</p>
      )}
      <h1 className="mb-3 text-2xl font-bold sm:text-3xl">{title}</h1>
      <p className="mb-8 max-w-md text-muted-foreground">{description}</p>
      {actions && <div className="flex flex-wrap justify-center gap-3">{actions}</div>}
    </div>
  );
}
