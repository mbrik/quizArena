import { useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useI18n } from "../lib/i18n";
import { Logo } from "./Logo";
import { ApiModeSwitch } from "./ui/ApiModeSwitch";
import { LanguageSwitcher } from "./ui/LanguageSwitcher";

export function LandingNavbar() {
  const { t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);

  const navigation = [
    { label: t.navFeatures, href: "/#features" },
    { label: t.navTeachers, href: "/#teachers" },
    { label: t.navStudents, href: "/#students" },
  ];

  return (
    <header className="relative z-50 border-b border-border/60 bg-white/95 backdrop-blur-xs">
      <nav
        aria-label="Main navigation"
        className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-6 lg:px-10"
      >
        <Logo />

        <div className="hidden items-center gap-8 lg:flex">
          {navigation.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-md px-1 py-1 text-sm font-medium text-ink-soft transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2"
            >
              {item.label}
            </a>
          ))}
        </div>

        <div className="hidden items-center gap-3.5 lg:flex">
          <div className="flex items-center gap-2 pe-3 border-e border-border">
            <ApiModeSwitch variant="subtle" />
            <LanguageSwitcher variant="compact" />
          </div>

          <Link
            to="/login"
            className="rounded-md px-2 py-1.5 text-sm font-semibold text-ink transition-colors hover:text-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2"
          >
            {t.navLogin}
          </Link>

          <Link
            to="/register"
            className="btn-press inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2"
          >
            {t.navGetStarted}
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <LanguageSwitcher variant="compact" />
          <button
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen(!menuOpen)}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-border text-ink transition-colors hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>

      {menuOpen && (
        <div
          id="mobile-navigation"
          className="animate-editorial-in absolute inset-x-0 top-full flex flex-col gap-4 border-t border-border bg-white px-6 py-5 shadow-md lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {navigation.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
              >
                {item.label}
              </a>
            ))}
          </div>

          <div className="flex flex-col gap-2.5 border-t border-border pt-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-soft">{t.languageLabel}</span>
              <div className="w-40">
                <LanguageSwitcher
                  variant="segmented"
                  onSelect={() => setMenuOpen(false)}
                />
              </div>
            </div>
            <ApiModeSwitch variant="default" />
          </div>

          <div className="flex flex-col gap-2.5 border-t border-border pt-4">
            <Link
              to="/login"
              onClick={() => setMenuOpen(false)}
              className="rounded-lg border border-border-strong bg-white px-5 py-2.5 text-center text-sm font-semibold text-ink transition-colors hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
            >
              {t.navLogin}
            </Link>

            <Link
              to="/register"
              onClick={() => setMenuOpen(false)}
              className="rounded-lg bg-brand px-5 py-2.5 text-center text-sm font-medium text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
            >
              {t.navGetStarted}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
