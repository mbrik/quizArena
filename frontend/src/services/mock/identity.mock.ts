import type { User, UserRole } from "../../types/quizarena";

import { session } from "../../utils/session";
import { ApiError } from "../api/errors";
import { mockAuth } from "./auth.mock";

async function requireUser(): Promise<User> {
  const token = session.getToken();

  if (!token) {
    throw new ApiError("Authentication is required.", 401, "UNAUTHORIZED");
  }

  return mockAuth.getCurrentUser(token);
}

async function requireRole(role: UserRole): Promise<User> {
  const user = await requireUser();

  if (user.role !== role) {
    throw new ApiError(
      "You do not have permission to perform this action.",
      403,
      "FORBIDDEN",
    );
  }

  return user;
}

export const mockIdentity = {
  requireUser,
  requireRole,
};
