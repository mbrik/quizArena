import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export interface SlidingTabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
}

interface SlidingTabsProps<T extends string = string> {
  items: readonly SlidingTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  variant?: "underline" | "segmented";
}

/**
 * Smooth sliding-indicator tablist (GPU translateX + width measurement).
 * Supports both underline (editorial filters) and segmented (sort toggles),
 * handles resize cleanly, and respects prefers-reduced-motion.
 */
export function SlidingTabs<T extends string = string>({
  items,
  value,
  onChange,
  ariaLabel,
  variant = "underline",
}: SlidingTabsProps<T>) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
    ready: boolean;
  }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const measure = useCallback(() => {
    const container = listRef.current;
    const activeBtn = tabRefs.current.get(value);
    if (!container || !activeBtn) return;
    setIndicator({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      ready: true,
    });
  }, [value]);

  useLayoutEffect(() => {
    measure();
  }, [measure, items]);

  useEffect(() => {
    window.addEventListener("resize", measure, { passive: true });
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  if (variant === "segmented") {
    return (
      <div
        ref={listRef}
        role="tablist"
        aria-label={ariaLabel}
        className="relative inline-flex items-center rounded-lg border border-border bg-paper-well p-1"
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1 bottom-1 left-0 rounded-md bg-white shadow-[0_1px_2px_rgba(23,23,23,0.06)] transition-[transform,width,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            indicator.ready ? "opacity-100" : "opacity-0"
          }`}
          style={{
            transform: `translateX(${indicator.left}px)`,
            width: `${indicator.width}px`,
          }}
        />
        {items.map((item) => {
          const active = item.id === value;
          return (
            <button
              key={item.id}
              ref={(el) => {
                if (el) tabRefs.current.set(item.id, el);
                else tabRefs.current.delete(item.id);
              }}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(item.id)}
              className={`relative z-10 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md px-3.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 ${
                active ? "text-ink" : "text-ink-soft hover:text-ink"
              }`}
            >
              <span>{item.label}</span>
              {typeof item.count === "number" && (
                <span className="tabular-num font-mono text-[11px] text-ink-soft">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto border-b border-border">
      <div
        ref={listRef}
        role="tablist"
        aria-label={ariaLabel}
        className="relative inline-flex min-w-full items-center gap-1"
      >
        {items.map((item) => {
          const active = item.id === value;
          return (
            <button
              key={item.id}
              ref={(el) => {
                if (el) tabRefs.current.set(item.id, el);
                else tabRefs.current.delete(item.id);
              }}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(item.id)}
              className={`relative inline-flex min-h-11 cursor-pointer items-center gap-2 px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest/40 ${
                active ? "font-semibold text-ink" : "text-ink-soft hover:text-ink"
              }`}
            >
              <span>{item.label}</span>
              {typeof item.count === "number" && (
                <span
                  className={`tabular-num rounded-full px-2 py-0.5 font-mono text-[11px] ${
                    active ? "bg-sage text-forest" : "bg-paper-well text-ink-soft"
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}

        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-0 left-0 h-[2px] rounded-full bg-forest transition-[transform,width,opacity] duration-220 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            indicator.ready ? "opacity-100" : "opacity-0"
          }`}
          style={{
            transform: `translateX(${indicator.left}px)`,
            width: `${indicator.width}px`,
          }}
        />
      </div>
    </div>
  );
}
