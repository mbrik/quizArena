import { createContext, useContext, useEffect, useState } from "react";

import type { ReactNode } from "react";
import type { User } from "../types/quizarena";
import type { RegistrationRequest } from "../types/auth";

import { authService } from "../services/api/auth.service";
import { ApiError } from "../services/api/errors";
import { session } from "../utils/session";

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  sessionError: string | null;
  login: (email: string, password: string) => Promise<User>;
  register: (data: RegistrationRequest) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      try {
        const token = session.getToken();

        if (!token) {
          session.clear();
          return;
        }

        const currentUser = await authService.getCurrentUser();

        if (!cancelled) {
          session.save({
            accessToken: token,
            user: currentUser,
          });

          setUser(currentUser);
        }
      } catch (error) {
        if (cancelled) return;

        if (error instanceof ApiError && error.status === 401) {
          session.clear();
        } else {
          setSessionError(
            "Unable to verify your session. Please reload or log in again.",
          );
        }

        setUser(null);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void restoreSession();

    return () => {
      cancelled = true;
    };
  }, []);

  async function login(email: string, password: string): Promise<User> {
    const authSession = await authService.login({
      email,
      password,
    });

    session.save(authSession);
    setUser(authSession.user);
    setSessionError(null);

    return authSession.user;
  }

  async function register(data: RegistrationRequest): Promise<User> {
    return authService.register(data);
  }

  async function logout(): Promise<void> {
    try {
      await authService.logout();
    } finally {
      setUser(null);
      setSessionError(null);
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        sessionError,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return context;
}
