function readPositiveNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }

  return parsed;
}

function readBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) {
    return fallback;
  }

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  throw new Error(`Invalid boolean environment value: ${value}`);
}

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000").replace(
  /\/+$/,
  "",
);

export const env = Object.freeze({
  apiBaseUrl,

  apiPrefix: "/api/v1",

  useMock: readBoolean(import.meta.env.VITE_USE_MOCK, import.meta.env.DEV),

  apiTimeoutMs: readPositiveNumber(import.meta.env.VITE_API_TIMEOUT_MS, 35000),

  coldStartThresholdMs: readPositiveNumber(
    import.meta.env.VITE_COLD_START_THRESHOLD_MS,
    2500,
  ),
});
