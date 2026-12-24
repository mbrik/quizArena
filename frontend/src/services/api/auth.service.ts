import type { AuthSession, User } from "../../types/quizarena";

import type { LoginRequest, RegistrationRequest } from "../../types/auth";

import { isMockModeEnabled } from "../../lib/api";
import { normalizeEmail } from "../../utils/authValidation";
import { session } from "../../utils/session";

import { httpClient } from "./client";
import { ApiError } from "./errors";

async function login(data: LoginRequest): Promise<AuthSession> {
  const payload: LoginRequest = {
    email: normalizeEmail(data.email),
    password: data.password,
  };

  if (isMockModeEnabled()) {
    const { mockAuth } = await import("../mock/auth.mock");

    return mockAuth.login(payload);
  }

  return httpClient.request<AuthSession>("/auth/login", {
    method: "POST",
    authenticated: false,
    body: payload,
  });
}

async function register(data: RegistrationRequest): Promise<User> {
  const payload: RegistrationRequest = {
    ...data,
    fullName: data.fullName.trim(),
    email: normalizeEmail(data.email),
  };

  if (isMockModeEnabled()) {
    const { mockAuth } = await import("../mock/auth.mock");

    return mockAuth.register(payload);
  }

  return httpClient.request<User>("/auth/register", {
    method: "POST",
    authenticated: false,
    body: payload,
  });
}

async function getCurrentUser(): Promise<User> {
  const token = session.getToken();

  if (!token) {
    throw new ApiError("You are not authenticated.", 401, "UNAUTHORIZED");
  }

  if (isMockModeEnabled()) {
    const { mockAuth } = await import("../mock/auth.mock");

    return mockAuth.getCurrentUser(token);
  }

  return httpClient.request<User>("/auth/me");
}

async function logout(): Promise<void> {
  const token = session.getToken();

  try {
    if (token && isMockModeEnabled()) {
      const { mockAuth } = await import("../mock/auth.mock");

      mockAuth.logout(token);
    }
  } finally {
    session.clear();
  }
}

export const authService = {
  login,
  register,
  getCurrentUser,
  logout,
};
