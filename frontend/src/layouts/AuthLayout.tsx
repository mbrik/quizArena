import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Logo } from "../components/Logo";
import authImage from "../assets/images/auth-portrait.png";
import { ApiModeSwitch } from "../components/ui/ApiModeSwitch";
import { LanguageSwitcher } from "../components/ui/LanguageSwitcher";
import { useI18n } from "../lib/i18n";

interface AuthLayoutProps {
  children: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  const { t } = useI18n();

  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-2">
      {/* Form side */}
      <div className="flex flex-col px-6 py-8 sm:px-12 lg:px-16">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Logo />
          <div className="flex items-center gap-2">
            <ApiModeSwitch variant="subtle" />
            <LanguageSwitcher variant="compact" />
          </div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-ink"
          >
            <ArrowLeft size={16} className="rtl:rotate-180" aria-hidden="true" />
            <span className="hidden sm:inline">{t.auth.backToHome}</span>
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-[400px]">{children}</div>
        </main>

        <footer className="text-xs text-muted">
          <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
            © {new Date().getFullYear()} QuizArena.
          </span>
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
            {t.auth.asideTitle}
          </h2>

          <p className="mt-5 max-w-md leading-relaxed text-white/80">
            {t.auth.asideDesc}
          </p>
        </div>
      </aside>
    </div>
  );
}
