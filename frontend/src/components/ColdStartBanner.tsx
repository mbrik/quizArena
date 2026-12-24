import { useEffect, useState } from "react";
import { CloudLightning, LoaderCircle } from "lucide-react";
import { api, isMockModeEnabled, subscribeColdStart } from "../lib/api";

export function ColdStartBanner() {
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

    if (!isMockModeEnabled()) {
      api.checkHealth().catch(() => {
        // Handled cleanly by page-level ErrorBanner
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
      className="border-b border-ochre-border bg-ochre-soft px-5 py-2.5 text-ink"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-xs sm:px-6 lg:px-10">
        <div className="flex items-start gap-2.5">
          <CloudLightning
            size={16}
            className="mt-0.5 shrink-0 text-ochre"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold text-ink">
              Waking up the backend server (free-tier cold start)…
            </p>
            <p className="text-muted">
              The API sleeps after 15 minutes of inactivity (~30s wake time). Please wait
              without refreshing.
            </p>
          </div>
        </div>
        <div className="tabular-num inline-flex items-center gap-2 rounded-full border border-ochre-border bg-white px-3 py-1 font-mono text-[11px] font-medium text-ochre">
          <LoaderCircle size={13} className="animate-spin" aria-hidden="true" />
          <span>
            {endpoint ? `${endpoint} · ` : ""}
            {elapsedSeconds}s / ~30s
          </span>
        </div>
      </div>
    </div>
  );
}
