import type { ReactNode } from "react";
import { useReadingProgressRef } from "../hooks/useScrollScrub";
import { isMockModeEnabled } from "../lib/api";
import { ColdStartBanner } from "./ColdStartBanner";
import { Navbar } from "./Navbar";

interface AppShellLayoutProps {
  children: ReactNode;
  hideFooter?: boolean;
  showReadingProgress?: boolean;
}

export function AppShellLayout({
  children,
  hideFooter = false,
  showReadingProgress = true,
}: AppShellLayoutProps) {
  const progressRef = useReadingProgressRef();
  const mockMode = isMockModeEnabled();

  return (
    <div className="bg-editorial-grain flex min-h-dvh flex-col text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:outline-none focus:ring-2 focus:ring-forest/40"
      >
        Skip to main content
      </a>

      {/* Razor-thin forest-green scroll/reading progress hairline */}
      {showReadingProgress && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-transparent"
        >
          <div
            ref={progressRef}
            className="h-full w-full origin-left bg-forest opacity-0 will-change-transform"
            style={{ transform: "scaleX(0)" }}
          />
        </div>
      )}

      <ColdStartBanner />
      <Navbar />

      <div id="main-content" className="flex-1">
        {children}
      </div>

      {!hideFooter && (
        <footer className="mt-24 border-t border-border bg-white">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-5 py-7 text-xs text-ink-soft sm:flex-row sm:items-center sm:px-6 lg:px-10">
            <p>© {new Date().getFullYear()} QuizArena — Timed Academic Assessments.</p>
            <div className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    mockMode ? "bg-gold" : "bg-forest"
                  }`}
                />
                {mockMode ? "Demo data mode" : "Live API connected"}
              </span>
              <span aria-hidden="true" className="text-border-strong">
                ·
              </span>
              <span>Server-enforced timing · Weighted scoring</span>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
