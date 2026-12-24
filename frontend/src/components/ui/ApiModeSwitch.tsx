import { useCallback, useEffect, useState } from "react";
import { Database, Globe, RefreshCw } from "lucide-react";

import { api, isMockModeEnabled, setMockModeOverride } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../lib/i18n";

type ApiHealthState = "demo" | "checking" | "healthy" | "unreachable";

interface ApiModeSwitchProps {
  variant?: "default" | "subtle" | "menu";
}

export function ApiModeSwitch({ variant = "default" }: ApiModeSwitchProps) {
  const { logout } = useAuth();
  const { t } = useI18n();

  const [mockMode] = useState(isMockModeEnabled);
  const [switching, setSwitching] = useState(false);
  const [health, setHealth] = useState<ApiHealthState>(mockMode ? "demo" : "checking");

  const probeHealth = useCallback(async () => {
    if (mockMode) {
      setHealth("demo");
      return;
    }

    setHealth("checking");
    try {
      await api.checkHealth();
      setHealth("healthy");
    } catch {
      setHealth("unreachable");
    }
  }, [mockMode]);

  useEffect(() => {
    if (variant === "menu" && !mockMode) {
      void probeHealth();
    }
  }, [mockMode, probeHealth, variant]);

  async function handleSwitch(nextMockMode: boolean) {
    if (switching || nextMockMode === mockMode) {
      return;
    }

    setSwitching(true);

    try {
      await logout();
    } catch (error) {
      console.error("Session cleanup failed:", error);
    } finally {
      setMockModeOverride(nextMockMode);
      window.location.replace("/login");
    }
  }

  const healthLabel =
    health === "demo"
      ? t.envMockStatus
      : health === "checking"
        ? t.envLiveChecking
        : health === "healthy"
          ? t.envLiveHealthy
          : t.envLiveUnreachable;

  const healthDotClass =
    health === "demo"
      ? "bg-gold"
      : health === "checking"
        ? "bg-ink-soft/50 animate-pulse"
        : health === "healthy"
          ? "bg-forest"
          : "bg-terracotta";

  if (variant === "menu") {
    return (
      <div className="space-y-2 rounded-lg border border-border bg-canvas/80 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-[0.1em] text-ink-soft uppercase">
              {t.envApiTitle}
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-ink">
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${healthDotClass}`}
              />
              <span className="truncate">{healthLabel}</span>
            </p>
          </div>

          {!mockMode && (
            <button
              type="button"
              onClick={() => void probeHealth()}
              disabled={health === "checking"}
              title={t.envRecheck}
              aria-label={t.envRecheck}
              className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-white text-ink-soft transition-colors hover:border-border-strong hover:text-ink disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
            >
              <RefreshCw
                size={12}
                className={health === "checking" ? "animate-spin" : ""}
                aria-hidden="true"
              />
            </button>
          )}
        </div>

        {import.meta.env.DEV && (
          <div
            role="group"
            aria-label="API mode"
            title={t.envTooltip}
            className="inline-flex w-full items-center gap-0.5 rounded-md border border-border bg-paper-well p-0.5"
          >
            <button
              type="button"
              disabled={switching}
              aria-pressed={mockMode}
              onClick={() => void handleSwitch(true)}
              className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded px-2 py-1.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 ${
                mockMode
                  ? "bg-white text-forest shadow-xs"
                  : "text-ink-soft hover:text-ink"
              }`}
            >
              <Database size={12} aria-hidden="true" />
              {t.mockBadge}
            </button>

            <button
              type="button"
              disabled={switching}
              aria-pressed={!mockMode}
              onClick={() => void handleSwitch(false)}
              className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded px-2 py-1.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 ${
                !mockMode
                  ? "bg-white text-forest shadow-xs"
                  : "text-ink-soft hover:text-ink"
              }`}
            >
              <Globe size={12} aria-hidden="true" />
              {t.liveBadge}
            </button>
          </div>
        )}
      </div>
    );
  }

  if (!import.meta.env.DEV) {
    return null;
  }

  if (variant === "subtle") {
    return (
      <div className="group/env relative inline-flex items-center">
        <div
          role="group"
          aria-label="Environment switcher"
          title={t.envTooltip}
          className="inline-flex items-center gap-0.5 rounded-full border border-border bg-canvas/90 p-0.5"
        >
          <button
            type="button"
            disabled={switching}
            aria-pressed={mockMode}
            onClick={() => void handleSwitch(true)}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 ${
              mockMode ? "bg-white text-forest shadow-xs" : "text-ink-soft hover:text-ink"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${
                mockMode ? "bg-gold" : "bg-border-strong"
              }`}
            />
            {t.mockBadge}
          </button>

          <button
            type="button"
            disabled={switching}
            aria-pressed={!mockMode}
            onClick={() => void handleSwitch(false)}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 ${
              !mockMode
                ? "bg-white text-forest shadow-xs"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${
                !mockMode ? "bg-forest" : "bg-border-strong"
              }`}
            />
            {t.liveBadge}
          </button>
        </div>

        <span
          role="tooltip"
          className="pointer-events-none absolute top-full end-0 z-50 mt-2 hidden w-56 rounded-lg border border-border-strong bg-white px-3 py-2 text-[11px] leading-snug text-ink-soft shadow-md group-hover/env:block group-focus-within/env:block"
        >
          {t.envTooltip}
        </span>
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label="API mode"
      title={t.envTooltip}
      className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface p-1"
    >
      <button
        type="button"
        disabled={switching}
        aria-pressed={mockMode}
        onClick={() => void handleSwitch(true)}
        className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 ${
          mockMode ? "bg-white text-forest shadow-xs" : "text-ink-soft hover:text-ink"
        }`}
      >
        <Database size={13} aria-hidden="true" />
        {t.mockBadge}
      </button>

      <button
        type="button"
        disabled={switching}
        aria-pressed={!mockMode}
        onClick={() => void handleSwitch(false)}
        className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 ${
          !mockMode ? "bg-white text-forest shadow-xs" : "text-ink-soft hover:text-ink"
        }`}
      >
        <Globe size={13} aria-hidden="true" />
        {t.liveBadge}
      </button>
    </div>
  );
}
