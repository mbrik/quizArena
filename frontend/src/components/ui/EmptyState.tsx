import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  eyebrow?: string;
  title: string;
  description: string;
  actions?: ReactNode;
  compact?: boolean;
}

/**
 * Editorial archival empty state — hairline emblem, Playfair Display heading,
 * concise secondary copy, and clear recovery actions.
 */
export function EmptyState({
  icon: Icon,
  eyebrow,
  title,
  description,
  actions,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={`rounded-xl border border-dashed border-border-strong bg-white text-center ${
        compact ? "px-6 py-9" : "px-6 py-14"
      }`}
    >
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-canvas text-forest">
        <Icon size={20} strokeWidth={1.6} aria-hidden="true" />
      </div>
      {eyebrow && (
        <p className="mt-4 text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
          {eyebrow}
        </p>
      )}
      <h3 className="font-display mt-2 text-xl font-semibold text-ink sm:text-2xl">
        {title}
      </h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-ink-soft">
        {description}
      </p>
      {actions && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          {actions}
        </div>
      )}
    </div>
  );
}
