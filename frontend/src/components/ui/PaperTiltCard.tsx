import { type ReactNode, useEffect, useRef } from "react";

interface PaperTiltCardProps {
  children: ReactNode;
  className?: string;
  /** Maximum tilt angle in degrees (restrained <= 4deg for archival stationery craft). */
  maxTilt?: number;
  /** Accent tint for the subtle directional paper-sheen highlight. */
  sheenTone?: "paper" | "gold" | "forest" | "pewter" | "bronze";
}

const SHEEN_GRADIENT: Record<NonNullable<PaperTiltCardProps["sheenTone"]>, string> = {
  paper: "rgba(255, 255, 255, 0.72)",
  gold: "rgba(214, 163, 75, 0.16)",
  forest: "rgba(52, 85, 74, 0.10)",
  pewter: "rgba(148, 163, 184, 0.18)",
  bronze: "rgba(185, 117, 73, 0.15)",
};

/**
 * Tactile "stationery & embossed plaque" wrapper using CSS 3D perspective +
 * rAF-smoothed rotateX/Y (zero React re-renders) and cursor-tracking paper sheen.
 * Automatically inert under prefers-reduced-motion or coarse touch devices.
 */
export function PaperTiltCard({
  children,
  className = "",
  maxTilt = 3.2,
  sheenTone = "paper",
}: PaperTiltCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const card = cardRef.current;
    const sheen = sheenRef.current;
    if (!card || !sheen) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
    if (reducedMotion || coarsePointer) return;

    const clampedMax = Math.min(4, Math.max(0.5, maxTilt));
    let targetRx = 0;
    let targetRy = 0;
    let currentRx = 0;
    let currentRy = 0;
    let targetSheenOpacity = 0;
    let rafId = 0;
    let running = false;

    const tick = () => {
      if (document.hidden) {
        running = false;
        return;
      }
      currentRx += (targetRx - currentRx) * 0.16;
      currentRy += (targetRy - currentRy) * 0.16;

      card.style.transform = `perspective(920px) rotateX(${currentRx.toFixed(3)}deg) rotateY(${currentRy.toFixed(3)}deg)`;

      if (
        Math.abs(targetRx - currentRx) < 0.02 &&
        Math.abs(targetRy - currentRy) < 0.02
      ) {
        currentRx = targetRx;
        currentRy = targetRy;
        card.style.transform =
          currentRx === 0 && currentRy === 0
            ? ""
            : `perspective(920px) rotateX(${currentRx.toFixed(3)}deg) rotateY(${currentRy.toFixed(3)}deg)`;
        running = false;
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const kick = () => {
      if (!running && !document.hidden) {
        running = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = card.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;

      targetRy = (px - 0.5) * 2 * clampedMax;
      targetRx = (0.5 - py) * 2 * clampedMax;
      targetSheenOpacity = 1;

      sheen.style.opacity = String(targetSheenOpacity);
      sheen.style.background = `radial-gradient(420px circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, ${SHEEN_GRADIENT[sheenTone]}, transparent 64%)`;
      kick();
    };

    const onPointerLeave = () => {
      targetRx = 0;
      targetRy = 0;
      targetSheenOpacity = 0;
      sheen.style.opacity = "0";
      kick();
    };

    card.addEventListener("pointermove", onPointerMove, { passive: true });
    card.addEventListener("pointerleave", onPointerLeave, { passive: true });

    return () => {
      card.removeEventListener("pointermove", onPointerMove);
      card.removeEventListener("pointerleave", onPointerLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
      card.style.transform = "";
      sheen.style.opacity = "0";
    };
  }, [maxTilt, sheenTone]);

  return (
    <div
      ref={cardRef}
      className={`relative will-change-transform ${className}`}
      style={{ transformStyle: "preserve-3d" }}
    >
      {/* Subtle top-edge archival paper sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px rounded-t-[inherit] bg-linear-to-r from-transparent via-white/90 to-transparent"
      />
      {/* Cursor-tracking specular sheen */}
      <div
        ref={sheenRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] opacity-0 transition-opacity duration-300"
      />
      {children}
    </div>
  );
}
