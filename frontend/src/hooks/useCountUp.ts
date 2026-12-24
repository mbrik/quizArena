import { useEffect, useState } from "react";

/**
 * Smoothly animates a numeric stat on mount using requestAnimationFrame.
 * Respects `prefers-reduced-motion: reduce` by returning the target immediately.
 */
export function useCountUp(target: number, durationMs = 450, decimals = 0): number {
  const [value, setValue] = useState<number>(target);

  useEffect(() => {
    if (!Number.isFinite(target)) {
      setValue(0);
      return;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || durationMs <= 0) {
      setValue(target);
      return;
    }

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      // Smooth ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = target * eased;
      const factor = Math.pow(10, decimals);
      setValue(Math.round(next * factor) / factor);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setValue(target);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, durationMs, decimals]);

  return value;
}
