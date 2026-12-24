import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, LogOut, Menu, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../lib/i18n";
import { getDisplayFullName, getUserInitials } from "../utils/userDisplay";
import { Logo } from "./Logo";
import { ApiModeSwitch } from "./ui/ApiModeSwitch";
import { LanguageSwitcher } from "./ui/LanguageSwitcher";

interface NavItem {
  label: string;
  to: string;
  match: (pathname: string) => boolean;
}

export function Navbar() {
  const { user, logout } = useAuth();
  const { locale, t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  // Smooth sliding indicator measurements
  const navTrackRef = useRef<HTMLDivElement | null>(null);
  const linkRefs = useRef<Map<string, HTMLAnchorElement>>(new Map());
  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
    visible: boolean;
  }>({ left: 0, width: 0, visible: false });

  const navItems: NavItem[] = useMemo(
    () =>
      user?.role === "teacher"
        ? [
            {
              label: t.navDashboard,
              to: "/dashboard",
              match: (p) => p === "/dashboard" || p.startsWith("/insights"),
            },
            {
              label: t.navBuilder,
              to: "/builder",
              match: (p) => p === "/builder" || p.startsWith("/builder/"),
            },
            {
              label: t.navLeaderboard,
              to: "/leaderboard",
              match: (p) => p === "/leaderboard",
            },
          ]
        : [
            {
              label: t.navDashboard,
              to: "/dashboard",
              match: (p) => p === "/dashboard" || p.startsWith("/arena"),
            },
            {
              label: t.navLeaderboard,
              to: "/leaderboard",
              match: (p) => p === "/leaderboard",
            },
          ],
    [t.navBuilder, t.navDashboard, t.navLeaderboard, user?.role],
  );

  const activeItem = navItems.find((item) => item.match(location.pathname));

  const measureIndicator = useCallback(() => {
    if (!activeItem || !navTrackRef.current) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const anchor = linkRefs.current.get(activeItem.to);
    if (!anchor) return;
    setIndicator({
      left: anchor.offsetLeft + 12,
      width: Math.max(0, anchor.offsetWidth - 24),
      visible: true,
    });
  }, [activeItem]);

  useLayoutEffect(() => {
    measureIndicator();
  }, [measureIndicator, location.pathname, locale]);

  useEffect(() => {
    window.addEventListener("resize", measureIndicator, { passive: true });
    return () => window.removeEventListener("resize", measureIndicator);
  }, [measureIndicator]);

  // Close menus on Escape or outside click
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

  const handleLogout = async () => {
    setAccountOpen(false);
    setMobileOpen(false);

    try {
      await logout();
    } catch (error) {
      console.error("Session cleanup failed:", error);
    } finally {
      navigate("/login", { replace: true });
    }
  };

  const roleLabel = user?.role === "teacher" ? t.roleTeacher : t.roleStudent;
  const displayName = getDisplayFullName(user);
  const avatarInitials = getUserInitials(user);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-white/94 backdrop-blur-xs">
      <nav
        aria-label="Application navigation"
        className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:px-6 lg:px-10"
      >
        <div className="flex h-full items-center gap-10">
          <Logo />

          {/* Desktop navigation with smooth GPU sliding active indicator */}
          {user && (
            <div
              ref={navTrackRef}
              className="relative hidden h-full items-center gap-1 lg:flex"
            >
              {navItems.map((item) => {
                const active = activeItem?.to === item.to;
                return (
                  <Link
                    key={item.to}
                    ref={(el) => {
                      if (el) linkRefs.current.set(item.to, el);
                      else linkRefs.current.delete(item.to);
                    }}
                    to={item.to}
                    aria-current={active ? "page" : undefined}
                    className={`rounded-md px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2 ${
                      active ? "font-semibold text-ink" : "text-ink-soft hover:text-ink"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}

              <span
                aria-hidden="true"
                className={`pointer-events-none absolute bottom-0 left-0 h-[2px] rounded-full bg-forest transition-[transform,width,opacity] duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                  indicator.visible ? "opacity-100" : "opacity-0"
                }`}
                style={{
                  transform: `translateX(${indicator.left}px)`,
                  width: `${indicator.width}px`,
                }}
              />
            </div>
          )}
        </div>

        {/* Desktop right controls */}
        {user && (
          <div className="hidden items-center gap-2.5 lg:flex">
            <LanguageSwitcher variant="compact" />

            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-semibold tracking-wide ${
                user.role === "teacher"
                  ? "border-ochre-border bg-ochre-soft text-ochre"
                  : "border-forest/20 bg-sage text-forest"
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
                className="btn-press inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-white px-2.5 py-1.5 text-sm font-medium text-ink transition-colors hover:border-border-strong hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand font-mono text-[11px] font-semibold text-white">
                  {avatarInitials}
                </span>
                <span className="max-w-[150px] truncate">{displayName}</span>
                <ChevronDown
                  size={15}
                  className={`text-ink-soft transition-transform duration-150 ${
                    accountOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {accountOpen && (
                <div
                  role="menu"
                  className="animate-editorial-in absolute end-0 mt-2 w-72 rounded-xl border border-border-strong bg-white p-2 shadow-[0_12px_32px_-14px_rgba(23,23,23,0.2)]"
                >
                  <div className="border-b border-border px-3 py-2.5">
                    <p className="truncate text-sm font-semibold text-ink">
                      {displayName}
                    </p>
                    <p className="truncate text-xs text-ink-soft">{user.email}</p>
                  </div>

                  <div className="space-y-2.5 px-1.5 py-2.5">
                    <ApiModeSwitch variant="menu" />

                    <div className="space-y-1.5 px-1">
                      <p className="text-[10px] font-semibold tracking-[0.1em] text-ink-soft uppercase">
                        {t.languageLabel}
                      </p>
                      <LanguageSwitcher
                        variant="segmented"
                        onSelect={() => setAccountOpen(false)}
                      />
                    </div>
                  </div>

                  <div className="border-t border-border pt-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-terracotta transition-colors hover:bg-terracotta-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-terracotta/40"
                    >
                      <LogOut size={14} aria-hidden="true" />
                      {t.navLogout}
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
            className="btn-press inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-border text-ink transition-colors hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 lg:hidden"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        )}
      </nav>

      {/* Mobile navigation drawer */}
      {user && mobileOpen && (
        <div
          id="app-mobile-drawer"
          className="animate-editorial-in border-t border-border bg-white px-5 py-5 lg:hidden"
        >
          <div className="mb-4 flex items-center justify-between rounded-xl border border-border bg-canvas px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand font-mono text-xs font-semibold text-white">
                {avatarInitials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{displayName}</p>
                <p className="truncate text-xs text-ink-soft">{user.email}</p>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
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
              const active = activeItem?.to === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-11 items-center rounded-lg px-3.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-sage font-semibold text-forest"
                      : "text-ink hover:bg-canvas"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

          <div className="mt-4 space-y-3 border-t border-border pt-4">
            <ApiModeSwitch variant="menu" />

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-ink-soft">{t.languageLabel}</span>
              <div className="w-40">
                <LanguageSwitcher
                  variant="segmented"
                  onSelect={() => setMobileOpen(false)}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-terracotta-border bg-terracotta-soft px-3.5 text-xs font-semibold text-terracotta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40"
            >
              <LogOut size={14} aria-hidden="true" />
              {t.navLogout}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
