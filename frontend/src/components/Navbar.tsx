import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, Database, Languages, LogOut, Menu, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { isMockModeEnabled, setMockModeOverride } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { Logo } from "./Logo";

interface NavItem {
  label: string;
  to: string;
  match: (pathname: string) => boolean;
}

function getInitials(name: string): string {
  const parts = name
    .replace(/^(prof\.|dr\.)\s*/i, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "QA";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Navbar() {
  const { user, logout } = useAuth();
  const { locale, toggleLocale } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mockMode, setMockMode] = useState<boolean>(() => isMockModeEnabled());
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  const navItems: NavItem[] =
    user?.role === "teacher"
      ? [
          {
            label: "Dashboard",
            to: "/dashboard",
            match: (p) => p === "/dashboard" || p.startsWith("/insights"),
          },
          {
            label: "Quiz Builder",
            to: "/builder",
            match: (p) => p === "/builder" || p.startsWith("/builder/"),
          },
          {
            label: "Leaderboard",
            to: "/leaderboard",
            match: (p) => p === "/leaderboard",
          },
        ]
      : [
          {
            label: "Dashboard",
            to: "/dashboard",
            match: (p) => p === "/dashboard" || p.startsWith("/arena"),
          },
          {
            label: "Leaderboard",
            to: "/leaderboard",
            match: (p) => p === "/leaderboard",
          },
        ];

  // Close account dropdown & mobile drawer on Escape or outside click
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAccountOpen(false);
        setMobileOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  const handleToggleApiMode = () => {
    const next = !mockMode;
    setMockModeOverride(next);
    setMockMode(next);
    window.location.reload();
  };

  const handleLogout = () => {
    setAccountOpen(false);
    setMobileOpen(false);
    logout();
    navigate("/login", { replace: true });
  };

  const roleLabel = user?.role === "teacher" ? "Teacher" : "Student";

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-white/95 backdrop-blur-xs">
      <nav
        aria-label="Application navigation"
        className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-5 sm:px-6 lg:px-10"
      >
        <div className="flex items-center gap-10">
          <Logo />

          {/* Desktop navigation with crisp bottom active indicator */}
          {user && (
            <div className="hidden items-center gap-1 lg:flex">
              {navItems.map((item) => {
                const active = item.match(location.pathname);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={active ? "page" : undefined}
                    className={`relative px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35 focus-visible:ring-offset-2 rounded-md ${
                      active ? "text-ink" : "text-muted hover:text-ink"
                    }`}
                  >
                    {item.label}
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-3 -bottom-[19px] h-[2px] rounded-full bg-forest transition-all duration-200 ${
                        active ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0"
                      }`}
                    />
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Desktop right controls */}
        {user && (
          <div className="hidden items-center gap-3 lg:flex">
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${
                user.role === "teacher"
                  ? "bg-ochre-soft text-ochre border border-ochre-border/70"
                  : "bg-sage text-forest border border-forest/15"
              }`}
            >
              {roleLabel}
            </span>

            {/* Account dropdown */}
            <div ref={accountMenuRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                onClick={() => setAccountOpen((prev) => !prev)}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-white px-2.5 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-xs font-semibold text-white">
                  {getInitials(user.fullName)}
                </span>
                <span className="max-w-[140px] truncate">{user.fullName}</span>
                <ChevronDown
                  size={15}
                  className={`text-muted transition-transform duration-150 ${
                    accountOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {accountOpen && (
                <div
                  role="menu"
                  className="animate-editorial-in absolute end-0 mt-2 w-64 rounded-xl border border-border bg-white p-2 shadow-sm"
                >
                  <div className="border-b border-border px-3 py-2.5">
                    <p className="truncate text-sm font-semibold text-ink">
                      {user.fullName}
                    </p>
                    <p className="truncate text-xs text-muted">{user.email}</p>
                  </div>

                  <div className="space-y-1 py-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleToggleApiMode}
                      className="flex min-h-10 w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-ink transition-colors hover:bg-surface"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Database size={14} className="text-muted" aria-hidden="true" />
                        Data source
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          mockMode ? "bg-ochre-soft text-ochre" : "bg-sage text-forest"
                        }`}
                      >
                        {mockMode ? "Mock" : "Live API"}
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        toggleLocale();
                        setAccountOpen(false);
                      }}
                      className="flex min-h-10 w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-ink transition-colors hover:bg-surface"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Languages size={14} className="text-muted" aria-hidden="true" />
                        Direction / Locale
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-muted uppercase">
                        {locale === "fr" ? "LTR · FR" : "RTL · AR"}
                      </span>
                    </button>
                  </div>

                  <div className="border-t border-border pt-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-terracotta transition-colors hover:bg-terracotta-soft"
                    >
                      <LogOut size={14} aria-hidden="true" />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mobile menu button */}
        {user && (
          <button
            type="button"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            aria-controls="app-mobile-drawer"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-border text-ink transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35 lg:hidden"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        )}
      </nav>

      {/* Mobile drawer */}
      {user && mobileOpen && (
        <div
          id="app-mobile-drawer"
          className="animate-editorial-in border-t border-border bg-white px-5 py-5 lg:hidden"
        >
          <div className="mb-4 flex items-center justify-between rounded-xl border border-border bg-canvas px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-semibold text-white">
                {getInitials(user.fullName)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{user.fullName}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                user.role === "teacher"
                  ? "bg-ochre-soft text-ochre"
                  : "bg-sage text-forest"
              }`}
            >
              {roleLabel}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const active = item.match(location.pathname);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-11 items-center rounded-lg px-3.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-sage text-forest font-semibold"
                      : "text-ink hover:bg-surface"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={handleToggleApiMode}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-medium text-ink"
            >
              <Database size={13} aria-hidden="true" />
              {mockMode ? "Mock mode" : "Live API"}
            </button>
            <button
              type="button"
              onClick={toggleLocale}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-medium text-ink"
            >
              <Languages size={13} aria-hidden="true" />
              {locale === "fr" ? "Switch to AR (RTL)" : "Switch to FR (LTR)"}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="ms-auto inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-terracotta-border bg-terracotta-soft px-3.5 text-xs font-semibold text-terracotta"
            >
              <LogOut size={14} aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
