import type { ReactNode } from "react";
import { ColdStartBanner } from "./ColdStartBanner";
import { Navbar } from "./Navbar";

interface AppShellLayoutProps {
  children: ReactNode;
  hideFooter?: boolean;
}

export function AppShellLayout({ children, hideFooter = false }: AppShellLayoutProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <ColdStartBanner />
      <Navbar />

      <div id="main-content" className="flex-1">
        {children}
      </div>

      {!hideFooter && (
        <footer className="mt-16 border-t border-border bg-white">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-5 py-6 text-xs text-muted sm:flex-row sm:items-center sm:px-6 lg:px-10">
            <p>© {new Date().getFullYear()} QuizArena — Timed Academic Assessments.</p>
            <p>Server-enforced timing · Weighted scoring</p>
          </div>
        </footer>
      )}
    </div>
  );
}
