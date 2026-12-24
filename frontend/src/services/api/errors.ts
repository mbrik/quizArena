export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(message: string, status: number, code: string, details?: unknown) {
    super(message);

    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getErrorCode(status: number): string {
  switch (status) {
    case 400:
      return "BAD_REQUEST";
    case 401:
      return "UNAUTHORIZED";
    case 403:
      return "FORBIDDEN";
    case 404:
      return "NOT_FOUND";
    case 409:
      return "CONFLICT";
    case 422:
      return "VALIDATION_ERROR";
    case 429:
      return "TOO_MANY_REQUESTS";
    case 503:
      return "SERVICE_UNAVAILABLE";
    default:
      return status >= 500 ? "SERVER_ERROR" : "UNKNOWN_ERROR";
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseApiError(status: number, body: unknown): ApiError {
  const detail = isRecord(body) ? body.detail : undefined;

  let message = `Request failed with status ${status}.`;
  let code = getErrorCode(status);

  if (typeof detail === "string") {
    message = detail;
  } else if (Array.isArray(detail)) {
    message = "Please check the submitted information.";
  } else if (isRecord(detail)) {
    if (typeof detail.message === "string") {
      message = detail.message;
    }

    if (typeof detail.code === "string") {
      code = detail.code;
    }
  }

  return new ApiError(message, status, code, detail);
}
