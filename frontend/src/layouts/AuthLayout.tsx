import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Logo } from "../components/Logo";
import authImage from "../assets/images/auth-portrait.png";
import { ApiModeSwitch } from "../components/ui/ApiModeSwitch";
interface AuthLayoutProps {
  children: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-2">
      {/* Form side */}
      <div className="flex flex-col px-6 py-8 sm:px-12 lg:px-16">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Logo />
          <ApiModeSwitch />
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-ink"
          >
            <ArrowLeft size={16} />
            <span className="hidden sm:inline">Back to home</span>
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-[400px]">{children}</div>
        </main>

        <footer className="text-xs text-muted">
          © {new Date().getFullYear()} QuizArena.
        </footer>
      </div>

      {/* Illustration side */}
      <aside className="relative hidden overflow-hidden bg-forest lg:block">
        <img
          src={authImage}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />

        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/80 to-transparent px-12 pb-14 pt-32 text-white">
          <h2 className="max-w-lg font-display text-4xl leading-tight xl:text-5xl">
            Every question is a new opportunity to learn.
          </h2>

          <p className="mt-5 max-w-md leading-relaxed text-white/80">
            Discover your potential, challenge your knowledge, and keep moving forward.
          </p>
        </div>
      </aside>
    </div>
  );
}
