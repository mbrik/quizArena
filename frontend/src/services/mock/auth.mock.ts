import type { AuthSession, User } from "../../types/quizarena";

import type { LoginRequest, RegistrationRequest } from "../../types/auth";

import { normalizeEmail, validateRegistration } from "../../utils/authValidation";

import { ApiError } from "../api/errors";

import { mockDatabase, type MockAccount } from "./database";

import { createSalt, hashMockPassword, verifyMockPassword } from "./password.mock";
import { ensureDemoAccounts } from "./seed.mock";
const SESSION_DURATION_MS = 60 * 60 * 1000;

function toPublicUser(account: MockAccount): User {
  return {
    id: account.id,
    fullName: account.fullName,
    email: account.email,
    role: account.role,
  };
}

async function register(data: RegistrationRequest): Promise<User> {
  await ensureDemoAccounts();

  const errors = validateRegistration(data);

  if (Object.keys(errors).length > 0) {
    throw new ApiError(
      "Please check the submitted information.",
      422,
      "VALIDATION_ERROR",
      errors,
    );
  }

  const email = normalizeEmail(data.email);

  const passwordSalt = createSalt();

  const passwordHash = await hashMockPassword(data.password, passwordSalt);

  const database = mockDatabase.load();

  const existingAccount = database.accounts.find((account) => account.email === email);

  if (existingAccount) {
    throw new ApiError(
      "An account with this email already exists.",
      409,
      "EMAIL_ALREADY_EXISTS",
    );
  }

  const account: MockAccount = {
    id: crypto.randomUUID(),
    fullName: data.fullName.trim(),
    email,
    role: data.role,
    passwordHash,
    passwordSalt,
  };

  if (data.role === "teacher") {
    const invitation = database.invitations.find(
      (item) => item.code === data.invitationCode.trim(),
    );

    if (!invitation || invitation.usedBy !== null || invitation.expiresAt <= Date.now()) {
      throw new ApiError(
        "The invitation code is invalid or expired.",
        403,
        "INVALID_INVITATION_CODE",
      );
    }

    invitation.usedBy = account.id;
  }

  database.accounts.push(account);

  mockDatabase.save(database);

  return toPublicUser(account);
}

async function login(data: LoginRequest): Promise<AuthSession> {
  await ensureDemoAccounts();

  const email = normalizeEmail(data.email);

  const database = mockDatabase.load();

  const account = database.accounts.find((item) => item.email === email);

  if (!account) {
    throw new ApiError("Invalid email or password.", 401, "UNAUTHORIZED");
  }

  const validPassword = await verifyMockPassword(
    data.password,
    account.passwordSalt,
    account.passwordHash,
  );

  if (!validPassword) {
    throw new ApiError("Invalid email or password.", 401, "UNAUTHORIZED");
  }

  const currentDatabase = mockDatabase.load();

  const currentAccount = currentDatabase.accounts.find((item) => item.id === account.id);

  if (!currentAccount) {
    throw new ApiError("Invalid email or password.", 401, "UNAUTHORIZED");
  }

  const accessToken = `mock_${crypto.randomUUID()}`;

  currentDatabase.sessions = currentDatabase.sessions.filter(
    (item) => item.expiresAt > Date.now(),
  );

  currentDatabase.sessions.push({
    token: accessToken,
    userId: currentAccount.id,
    expiresAt: Date.now() + SESSION_DURATION_MS,
  });

  mockDatabase.save(currentDatabase);

  return {
    accessToken,
    user: toPublicUser(currentAccount),
  };
}

async function getCurrentUser(token: string): Promise<User> {
  const database = mockDatabase.load();

  const activeSession = database.sessions.find(
    (item) => item.token === token && item.expiresAt > Date.now(),
  );

  if (!activeSession) {
    throw new ApiError("Your session has expired.", 401, "UNAUTHORIZED");
  }

  const account = database.accounts.find((item) => item.id === activeSession.userId);

  if (!account) {
    throw new ApiError("Account not found.", 401, "UNAUTHORIZED");
  }

  return toPublicUser(account);
}

function logout(token: string): void {
  const database = mockDatabase.load();

  database.sessions = database.sessions.filter((item) => item.token !== token);

  mockDatabase.save(database);
}

export const mockAuth = {
  register,
  login,
  getCurrentUser,
  logout,
};
