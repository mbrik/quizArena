import { AlertCircle, RefreshCw, ShieldAlert, WifiOff } from "lucide-react";
import { ApiClientError } from "../types/quizarena";

interface ErrorBannerProps {
  error: unknown;
  onRetry?: () => void;
}

export function ErrorBanner({ error, onRetry }: ErrorBannerProps) {
  if (!error) return null;

  const isApiError = error instanceof ApiClientError;
  const status = isApiError ? error.status : undefined;
  const code = isApiError ? error.code : "SERVER_ERROR";
  const message =
    error instanceof Error ? error.message : "An unexpected error occurred.";

  const isNetworkOrExternal = code === "NETWORK_ERROR" || code === "EXTERNAL_API_DOWN";
  const isPermission = code === "UNAUTHORIZED" || code === "FORBIDDEN";

  const Icon = isNetworkOrExternal ? WifiOff : isPermission ? ShieldAlert : AlertCircle;

  return (
    <div
      role="alert"
      className="animate-editorial-in rounded-xl border border-terracotta-border bg-terracotta-soft px-5 py-4 text-ink"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <Icon
            size={18}
            strokeWidth={1.75}
            className="mt-0.5 shrink-0 text-terracotta"
            aria-hidden="true"
          />
          <div>
            <p className="text-[11px] font-semibold tracking-[0.12em] text-terracotta uppercase">
              {status ? `Request Error · HTTP ${status}` : "Connection Notice"}
            </p>
            <p className="mt-0.5 text-sm leading-relaxed text-ink">{message}</p>
          </div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="btn-press inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-terracotta-border bg-white px-3.5 py-1.5 text-xs font-semibold text-terracotta transition-colors hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40"
          >
            <RefreshCw size={13} aria-hidden="true" />
            Try again
          </button>
        )}
      </div>
    </div>
  );
}
