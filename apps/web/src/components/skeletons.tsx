import { Skeleton } from "@/components/ui/skeleton";
import { SiteHeader } from "@/components/site-header";
import { cn } from "@/lib/utils";

/** Same shape as <RecipeCard>: image, title, description, badges, meta lines. */
export function RecipeCardSkeleton() {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border bg-card">
      <Skeleton className="aspect-video w-full rounded-none" />
      <div className="space-y-3 p-6">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
        <div className="flex gap-2 pt-1">
          <Skeleton className="h-5 w-14 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-3.5 w-28" />
      </div>
    </div>
  );
}

/** Grid of card skeletons; pass the same grid classes as the real list. */
export function RecipeGridSkeleton({
  count = 8,
  className = "grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={className} role="status" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <RecipeCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Rows of text-ish placeholders, e.g. grocery lists. */
export function ListSkeleton({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("space-y-3", className)} role="status" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 rounded-xl border p-4">
          <Skeleton className="size-10 shrink-0 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-1/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Full-page skeleton matching the recipe detail layout (main column + sidebar). */
export function RecipeDetailSkeleton() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main
        className="mx-auto max-w-7xl px-6 py-8 lg:px-12"
        role="status"
        aria-busy="true"
        aria-label="Loading"
      >
        <Skeleton className="mb-6 aspect-[21/9] w-full rounded-xl" />
        <Skeleton className="mb-3 h-9 w-2/3" />
        <Skeleton className="mb-2 h-4 w-full max-w-2xl" />
        <Skeleton className="mb-6 h-4 w-1/2 max-w-xl" />
        <div className="mb-8 flex gap-2">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-24" />
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {[5, 4].map((lines, i) => (
              <div key={i} className="space-y-3 rounded-xl border p-6">
                <Skeleton className="mb-2 h-6 w-40" />
                {Array.from({ length: lines }, (_, j) => (
                  <Skeleton key={j} className="h-4" style={{ width: `${90 - j * 12}%` }} />
                ))}
              </div>
            ))}
          </div>
          <div className="space-y-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="space-y-3 rounded-xl border p-6">
                <Skeleton className="h-5 w-28" />
                <Skeleton className="h-4 w-20" />
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

/** Simple centered page skeleton for screens that need a header + block. */
export function PageSkeleton({ children }: { children?: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-6 py-8 lg:px-12">
        <Skeleton className="mb-8 h-9 w-64" />
        {children ?? <ListSkeleton />}
      </main>
    </div>
  );
}
