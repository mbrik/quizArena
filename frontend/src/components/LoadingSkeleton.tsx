export function CardGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-xl border border-border bg-white p-6"
        >
          <div className="flex items-center justify-between">
            <div className="h-5 w-24 rounded-full bg-surface" />
            <div className="h-5 w-16 rounded-full bg-surface" />
          </div>
          <div className="mt-4 h-6 w-4/5 rounded bg-surface" />
          <div className="mt-2.5 h-4 w-full rounded bg-surface/80" />
          <div className="mt-1.5 h-4 w-3/4 rounded bg-surface/80" />
          <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
            <div className="h-4 w-28 rounded bg-surface" />
            <div className="h-9 w-24 rounded-lg bg-surface" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div
      className="animate-pulse overflow-hidden rounded-xl border border-border bg-white"
      aria-busy="true"
    >
      <div className="border-b border-border bg-surface/60 px-6 py-3.5">
        <div className="h-3.5 w-48 rounded bg-border/80" />
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="flex items-center justify-between px-6 py-4">
            <div className="h-4 w-1/3 rounded bg-surface" />
            <div className="h-4 w-1/4 rounded bg-surface/80" />
            <div className="h-4 w-16 rounded bg-surface" />
          </div>
        ))}
      </div>
    </div>
  );
}
