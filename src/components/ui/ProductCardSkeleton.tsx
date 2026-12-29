export function ProductCardSkeleton() {
  return (
    <div
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface-card"
      aria-hidden="true"
    >
      <div className="skeleton-shimmer aspect-square w-full bg-surface-elevated" />
      <div className="flex flex-1 flex-col gap-2.5 p-3 sm:p-3.5">
        <div className="skeleton-shimmer h-3 w-1/3 rounded bg-surface-elevated" />
        <div className="space-y-1.5 min-h-[2.5rem]">
          <div className="skeleton-shimmer h-4 w-5/6 rounded bg-surface-elevated" />
          <div className="skeleton-shimmer h-4 w-2/3 rounded bg-surface-elevated" />
        </div>
        <div className="mt-auto flex flex-col gap-2.5 border-t border-border pt-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <div className="skeleton-shimmer h-2.5 w-14 rounded bg-surface-elevated" />
            <div className="skeleton-shimmer h-5 w-20 rounded bg-surface-elevated" />
          </div>
          <div className="skeleton-shimmer h-11 w-full rounded-xl bg-surface-elevated sm:w-24" />
        </div>
      </div>
    </div>
  );
}
