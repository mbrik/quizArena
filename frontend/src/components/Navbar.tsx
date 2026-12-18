import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Database,
  Languages,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  Trophy,
  Zap,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { isMockModeEnabled, setMockModeOverride } from "../lib/api";
import { useI18n } from "../lib/i18n";

export function Navbar() {
  const { user, logout } = useAuth();
  const { locale, t, toggleLocale } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const [mockMode, setMockMode] = useState<boolean>(() => isMockModeEnabled());

  const handleToggleApiMode = () => {
    const next = !mockMode;
    setMockModeOverride(next);
    setMockMode(next);
    window.location.reload();
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const linkClass = (path: string) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
      location.pathname === path
        ? "bg-indigo-50 text-indigo-700"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-base font-bold leading-tight text-slate-900">
              QuizArena
            </span>
            <span className="block text-[11px] text-slate-500">{t.brandSubtitle}</span>
          </div>
        </Link>

        {user && (
          <nav className="flex flex-wrap items-center gap-1">
            <Link to="/" className={linkClass("/")}>
              <LayoutDashboard className="h-4 w-4" />
              {t.navDashboard}
            </Link>
            {user.role === "teacher" && (
              <Link to="/builder" className={linkClass("/builder")}>
                <PlusCircle className="h-4 w-4" />
                {t.navBuilder}
              </Link>
            )}
            <Link to="/leaderboard" className={linkClass("/leaderboard")}>
              <Trophy className="h-4 w-4" />
              {t.navLeaderboard}
            </Link>
          </nav>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleApiMode}
            title="Basculer entre données Mock locales et FastAPI Live"
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
              mockMode
                ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
            }`}
          >
            <Database className="h-3.5 w-3.5" />
            {mockMode ? t.mockBadge : t.liveBadge}
          </button>

          <button
            type="button"
            onClick={toggleLocale}
            title="Basculer FR / AR (RTL)"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <Languages className="h-3.5 w-3.5" />
            {locale === "fr" ? "AR" : "FR"}
          </button>

          {user && (
            <div className="flex items-center gap-2 border-s border-slate-200 ps-2">
              <div className="hidden text-end sm:block">
                <p className="text-xs font-semibold text-slate-800">{user.fullName}</p>
                <p className="text-[11px] text-indigo-600">
                  {user.role === "teacher" ? t.roleTeacher : t.roleStudent}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title={t.navLogout}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{t.navLogout}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
