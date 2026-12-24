import { Link } from "react-router-dom";
import { ArrowLeft, Compass } from "lucide-react";
import { Logo } from "../components/Logo";

export function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-ink">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex h-18 max-w-7xl items-center px-6 lg:px-10">
          <Logo />
        </div>
      </header>
      <main className="mx-auto flex flex-1 max-w-lg flex-col items-center justify-center px-6 py-20 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-white text-forest">
          <Compass size={22} strokeWidth={1.65} aria-hidden="true" />
        </div>
        <p className="mt-5 font-mono text-xs font-semibold tracking-widest text-muted uppercase">
          404 · Page Not Found
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold text-ink sm:text-4xl">
          This page doesn&apos;t <span className="italic text-forest">exist.</span>
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          The route you requested may have moved or is unavailable for your current
          session.
        </p>
        <Link
          to="/"
          className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Return to QuizArena
        </Link>
      </main>
    </div>
  );
}
