import { useState } from "react";
import { Database, Globe } from "lucide-react";

import { isMockModeEnabled, setMockModeOverride } from "../../lib/api";

import { useAuth } from "../../context/AuthContext";

export function ApiModeSwitch() {
  const { logout } = useAuth();

  const [mockMode] = useState(isMockModeEnabled);
  const [switching, setSwitching] = useState(false);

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

  if (!import.meta.env.DEV) {
    return null;
  }

  return (
    <div
      role="group"
      aria-label="API mode"
      className="inline-flex items-center gap-1 rounded-lg bg-surface p-1"
    >
      <button
        type="button"
        disabled={switching}
        aria-pressed={mockMode}
        onClick={() => void handleSwitch(true)}
        className={`flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors ${
          mockMode ? "bg-white text-forest shadow-sm" : "text-muted hover:text-ink"
        }`}
      >
        <Database size={14} />
        Mock
      </button>

      <button
        type="button"
        disabled={switching}
        aria-pressed={!mockMode}
        onClick={() => void handleSwitch(false)}
        className={`flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors ${
          !mockMode ? "bg-white text-forest shadow-sm" : "text-muted hover:text-ink"
        }`}
      >
        <Globe size={14} />
        Live API
      </button>
    </div>
  );
}
