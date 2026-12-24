import { useReadingProgressRef } from "../../hooks/useScrollScrub";

/**
 * Razor-thin forest-green scroll progress hairline fixed along the top edge.
 * Zero React re-renders: animated smoothly via rAF + transform: scaleX().
 */
export function ScrollProgressBar() {
  const progressRef = useReadingProgressRef();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-transparent"
    >
      <div
        ref={progressRef}
        className="h-full w-full ltr:origin-left rtl:origin-right bg-forest opacity-0 will-change-transform"
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  );
}
