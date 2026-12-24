import { Link } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Compass } from "lucide-react";
import { Logo } from "../components/Logo";
import { useAuth } from "../context/AuthContext";

export function NotFoundPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="bg-editorial-grain flex min-h-dvh flex-col text-ink">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-6 lg:px-10">
          <Logo />
          <Link
            to={isAuthenticated ? "/dashboard" : "/login"}
            className="text-sm font-medium text-ink-soft transition-colors hover:text-ink"
          >
            {isAuthenticated ? "Dashboard" : "Log in"}
          </Link>
        </div>
      </header>
      <main className="animate-editorial-in mx-auto flex flex-1 max-w-lg flex-col items-center justify-center px-6 py-20 text-center">
        <div className="flex h-13 w-13 items-center justify-center rounded-xl border border-border-strong bg-white text-forest">
          <Compass size={22} strokeWidth={1.6} aria-hidden="true" />
        </div>
        <p className="mt-6 font-mono text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
          404 · Page Not Found
        </p>
        <h1 className="font-display mt-2.5 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          This page doesn&apos;t <span className="italic text-forest">exist.</span>
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
          The route you requested may have moved, expired, or is outside your current
          workspace permissions.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            to={isAuthenticated ? "/dashboard" : "/"}
            className="btn-press cta-glide inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2"
          >
            {isAuthenticated ? (
              <>
                Open dashboard
                <ArrowUpRight
                  size={16}
                  className="cta-arrow cta-arrow-ne"
                  aria-hidden="true"
                />
              </>
            ) : (
              <>
                <ArrowLeft size={16} aria-hidden="true" />
                Return to QuizArena
              </>
            )}
          </Link>
          {isAuthenticated && (
            <Link
              to="/"
              className="btn-press inline-flex min-h-11 items-center rounded-lg border border-border bg-white px-4 text-sm font-medium text-ink hover:border-border-strong hover:bg-canvas"
            >
              Landing page
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}
