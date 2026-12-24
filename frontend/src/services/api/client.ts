import { env } from "../../config/env";
import { session } from "../../utils/session";
import { ApiError, parseApiError } from "./errors";

type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  authenticated?: boolean;
  versioned?: boolean;
  signal?: AbortSignal;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const {
    method = "GET",
    body,
    authenticated = true,
    versioned = true,
    signal,
  } = options;

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  const prefix = versioned ? env.apiPrefix : "";

  const url = `${env.apiBaseUrl}${prefix}${normalizedPath}`;

  const headers = new Headers({
    Accept: "application/json",
  });

  if (body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  if (authenticated) {
    const token = session.getToken();

    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const controller = new AbortController();

  let timedOut = false;

  const abortRequest = () => controller.abort();

  if (signal?.aborted) {
    controller.abort();
  } else {
    signal?.addEventListener("abort", abortRequest, {
      once: true,
    });
  }

  const timeout = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, env.apiTimeoutMs);

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (response.status === 204) {
      return undefined as T;
    }

    const rawBody = await response.text();

    let data: unknown;

    if (rawBody) {
      try {
        data = JSON.parse(rawBody);
      } catch {
        if (response.ok) {
          throw new ApiError(
            "The server returned an invalid response.",
            response.status,
            "INVALID_RESPONSE",
          );
        }
      }
    }

    if (!response.ok) {
      throw parseApiError(response.status, data);
    }

    if (data === undefined) {
      throw new ApiError(
        "The server returned an empty response.",
        response.status,
        "INVALID_RESPONSE",
      );
    }

    return data as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    if (timedOut) {
      throw new ApiError("The request took too long. Please try again.", 0, "TIMEOUT");
    }

    if (controller.signal.aborted) {
      throw new ApiError("The request was cancelled.", 0, "REQUEST_CANCELLED");
    }

    throw new ApiError("Unable to connect to the server.", 0, "NETWORK_ERROR");
  } finally {
    window.clearTimeout(timeout);

    signal?.removeEventListener("abort", abortRequest);
  }
}

export const httpClient = {
  request,
};
