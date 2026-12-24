import { LoaderCircle } from "lucide-react";

export function AuthLoadingScreen() {
  return (
    <div
      className="flex min-h-dvh items-center justify-center bg-white"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-5">
        <div className="flex items-center gap-2">
          <span className="font-display text-3xl font-semibold tracking-tight text-ink">
            QuizArena
            <span className="text-gold">.</span>
          </span>
        </div>

        <LoaderCircle className="h-6 w-6 animate-spin text-forest" aria-hidden="true" />

        <p className="text-sm text-muted">Preparing your workspace...</p>
      </div>
    </div>
  );
}
