import { useEffect, useRef } from "react";

interface ScrollParallaxOptions {
  /** Max vertical pixel shift across viewport traversal (kept restrained: 8–22px). */
  amplitude?: number;
  /** Lerp factor per animation frame (0.08–0.18 feels weighted & smooth). */
  smoothing?: number;
}

/**
 * Smooth scroll-linked vertical parallax (translate3d) that mutates the target
 * DOM element directly inside requestAnimationFrame — zero React re-renders.
 * Automatically pauses when offscreen (IntersectionObserver), when the tab is
 * hidden (visibilitychange), and disables under prefers-reduced-motion.
 */
export function useScrollParallax<T extends HTMLElement>({
  amplitude = 14,
  smoothing = 0.12,
}: ScrollParallaxOptions = {}) {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      el.style.transform = "";
      return;
    }

    let inView = true;
    let rafId = 0;
    let currentY = 0;
    let targetY = 0;
    let running = false;

    const computeTarget = () => {
      const rect = el.getBoundingClientRect();
      const viewportH = window.innerHeight || 1;
      // Normalized progress in [-0.5, 0.5] centered in viewport
      const center = rect.top + rect.height * 0.5;
      const normalized = Math.max(
        -1,
        Math.min(1, (center - viewportH * 0.5) / viewportH),
      );
      targetY = normalized * amplitude;
    };

    const tick = () => {
      if (!inView || document.hidden) {
        running = false;
        return;
      }
      currentY += (targetY - currentY) * smoothing;
      if (Math.abs(targetY - currentY) < 0.08) {
        currentY = targetY;
        el.style.transform = `translate3d(0, ${currentY.toFixed(2)}px, 0)`;
        running = false;
        return;
      }
      el.style.transform = `translate3d(0, ${currentY.toFixed(2)}px, 0)`;
      rafId = window.requestAnimationFrame(tick);
    };

    const kick = () => {
      if (!inView || document.hidden) return;
      computeTarget();
      if (!running) {
        running = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        inView = Boolean(entry?.isIntersecting);
        if (inView) {
          kick();
        } else if (rafId) {
          window.cancelAnimationFrame(rafId);
          running = false;
        }
      },
      { rootMargin: "80px 0px" },
    );
    io.observe(el);

    const onVisibility = () => {
      if (document.hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        running = false;
      } else if (!document.hidden && inView) {
        kick();
      }
    };

    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    kick();

    return () => {
      io.disconnect();
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
      document.removeEventListener("visibilitychange", onVisibility);
      if (rafId) window.cancelAnimationFrame(rafId);
      el.style.transform = "";
    };
  }, [amplitude, smoothing]);

  return ref;
}

/**
 * Zero-re-render scroll/reading progress hairline ref.
 * Drives `transform: scaleX(0..1)` on the attached bar inside rAF with lerp.
 */
export function useReadingProgressRef() {
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let current = 0;
    let target = 0;
    let running = false;

    const readProgress = () => {
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      if (scrollable <= 16) return 0;
      return Math.max(0, Math.min(1, window.scrollY / scrollable));
    };

    const applyBar = (value: number) => {
      bar.style.transform = `scaleX(${value.toFixed(4)})`;
      bar.style.opacity = value > 0.005 ? "1" : "0";
    };

    const tick = () => {
      if (document.hidden) {
        running = false;
        return;
      }
      current += (target - current) * 0.18;
      if (Math.abs(target - current) < 0.001) {
        current = target;
        applyBar(current);
        running = false;
        return;
      }
      applyBar(current);
      rafId = window.requestAnimationFrame(tick);
    };

    const onScroll = () => {
      target = readProgress();
      if (prefersReduced) {
        current = target;
        applyBar(current);
        return;
      }
      if (!running && !document.hidden) {
        running = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onVisibility = () => {
      if (document.hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        running = false;
      } else if (!document.hidden) {
        onScroll();
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    onScroll();

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return barRef;
}
