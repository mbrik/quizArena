import type { ReactNode } from "react";
import { isMockModeEnabled } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { ColdStartBanner } from "./ColdStartBanner";
import { Navbar } from "./Navbar";
import { ScrollProgressBar } from "./ui/ScrollProgressBar";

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
  const { t } = useI18n();
  const mockMode = isMockModeEnabled();

  return (
    <div className="bg-editorial-grain flex min-h-dvh flex-col text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:outline-none focus:ring-2 focus:ring-forest/40"
      >
        {t.skipToMain}
      </a>

      {/* Razor-thin forest-green scroll/reading progress hairline */}
      {showReadingProgress && <ScrollProgressBar />}

      <ColdStartBanner />
      <Navbar />

      <div id="main-content" className="flex-1">
        {children}
      </div>

      {!hideFooter && (
        <footer className="mt-24 border-t border-border bg-white">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-5 py-7 text-xs text-ink-soft sm:flex-row sm:items-center sm:px-6 lg:px-10">
            <p>
              <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                © {new Date().getFullYear()} QuizArena
              </span>{" "}
              — {t.footerAppCopy}
            </p>
            <div className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-canvas px-2.5 py-0.5 text-ink">
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    mockMode ? "bg-gold" : "bg-forest"
                  }`}
                />
                {mockMode ? t.footerMockPill : t.footerLivePill}
              </span>
              <span aria-hidden="true" className="text-border-strong">
                ·
              </span>
              <span>{t.footerTagline}</span>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
