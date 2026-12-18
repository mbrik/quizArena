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
    error instanceof Error ? error.message : "Une erreur inattendue s'est produite.";

  const isNetworkOrExternal = code === "NETWORK_ERROR" || code === "EXTERNAL_API_DOWN";
  const isPermission = code === "UNAUTHORIZED" || code === "FORBIDDEN";

  const Icon = isNetworkOrExternal ? WifiOff : isPermission ? ShieldAlert : AlertCircle;

  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-900"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <Icon className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <p className="text-sm font-semibold">
              {status ? `Erreur HTTP ${status}` : "Incident de communication"}
            </p>
            <p className="mt-0.5 text-sm text-rose-800">{message}</p>
          </div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Réessayer
          </button>
        )}
      </div>
    </div>
  );
}
