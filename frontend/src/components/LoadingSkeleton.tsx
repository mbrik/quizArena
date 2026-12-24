export function LedgerStatsSkeleton() {
  return (
    <div
      className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0"
      aria-busy="true"
      aria-label="Loading summary metrics"
    >
      {Array.from({ length: 4 }).map((_, idx) => (
        <div key={idx} className="p-5 sm:px-6">
          <div className="skeleton-parchment h-3 w-24 rounded" />
          <div className="skeleton-parchment mt-3.5 h-8 w-20 rounded" />
        </div>
      ))}
    </div>
  );
}

export function QuizBentoSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading assessments">
      {/* Featured bento sheet placeholder */}
      <div className="rounded-xl border border-border bg-white p-7 sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <div className="skeleton-parchment h-4 w-32 rounded-full" />
          <div className="skeleton-parchment h-5 w-20 rounded-full" />
        </div>
        <div className="skeleton-parchment mt-5 h-8 w-2/3 rounded" />
        <div className="skeleton-parchment mt-3 h-4 w-4/5 rounded" />
        <div className="mt-7 flex items-center justify-between border-t border-border pt-5">
          <div className="skeleton-parchment h-4 w-44 rounded" />
          <div className="skeleton-parchment h-11 w-40 rounded-lg" />
        </div>
      </div>

      <CardGridSkeleton count={3} />
    </div>
  );
}

export function CardGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
      aria-label="Loading cards"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="rounded-xl border border-border bg-white p-6">
          <div className="flex items-center justify-between">
            <div className="skeleton-parchment h-4 w-24 rounded-full" />
            <div className="skeleton-parchment h-5 w-16 rounded-full" />
          </div>
          <div className="skeleton-parchment mt-4 h-6 w-4/5 rounded" />
          <div className="skeleton-parchment mt-2.5 h-4 w-full rounded" />
          <div className="skeleton-parchment mt-1.5 h-4 w-3/4 rounded" />
          <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
            <div className="skeleton-parchment h-4 w-28 rounded" />
            <div className="skeleton-parchment h-10 w-28 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div
      className="overflow-hidden rounded-xl border border-border bg-white"
      aria-busy="true"
      aria-label="Loading table rows"
    >
      <div className="border-b border-border bg-canvas px-6 py-3.5">
        <div className="skeleton-parchment h-3.5 w-48 rounded" />
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 px-6 py-4">
            <div className="skeleton-parchment h-4 w-1/3 rounded" />
            <div className="skeleton-parchment h-4 w-1/4 rounded" />
            <div className="skeleton-parchment h-4 w-16 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}
