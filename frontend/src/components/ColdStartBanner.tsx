import { useEffect, useState } from "react";
import { CloudLightning, Loader2 } from "lucide-react";
import { api, isMockModeEnabled, subscribeColdStart } from "../lib/api";
import { useI18n } from "../lib/i18n";

export function ColdStartBanner() {
  const { t } = useI18n();
  const [isWaking, setIsWaking] = useState(false);
  const [endpoint, setEndpoint] = useState<string | undefined>();
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const unsubscribe = subscribeColdStart((waking, path) => {
      setIsWaking(waking);
      setEndpoint(path);
      if (!waking) {
        setElapsedSeconds(0);
      }
    });

    // Proactive /health warm-up ping on app boot in Live API mode
    if (!isMockModeEnabled()) {
      api.checkHealth().catch(() => {
        // Handled gracefully by individual views if backend is unreachable
      });
    }

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!isWaking) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isWaking]);

  if (!isWaking) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-amber-300 bg-amber-50 px-4 py-3 text-amber-950"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 text-sm">
        <div className="flex items-start gap-3">
          <CloudLightning className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">{t.coldStartTitle}</p>
            <p className="text-xs text-amber-800">{t.coldStartBody}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-900">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>
            {endpoint ? `${endpoint} · ` : ""}
            {elapsedSeconds}s / ~30s
          </span>
        </div>
      </div>
    </div>
  );
}
