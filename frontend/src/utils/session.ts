import type { AuthSession, User } from "../types/quizarena";

const TOKEN_STORAGE_KEY = "quizarena_token";
const USER_STORAGE_KEY = "quizarena_user";

export const session = {
  getToken(): string | null {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  },

  getUser(): User | null {
    try {
      const raw = localStorage.getItem(USER_STORAGE_KEY);

      if (!raw) {
        return null;
      }

      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  },

  save(authSession: AuthSession): void {
    localStorage.setItem(TOKEN_STORAGE_KEY, authSession.accessToken);

    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(authSession.user));
  },

  clear(): void {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
  },
};
