import { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShellLayout } from "./components/AppShellLayout";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { I18nProvider } from "./lib/i18n";
import { DashboardPage } from "./pages/DashboardPage";
import { LandingPage } from "./pages/LandingPage";
import { LeaderboardPage } from "./pages/LeaderboardPage";
import { LoginPage } from "./pages/LoginPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { QuizBuilderPage } from "./pages/QuizBuilderPage";
import { QuizInsightsPage } from "./pages/QuizInsightsPage";
import { RegisterPage } from "./pages/RegisterPage";
import { TimedArenaPage } from "./pages/TimedArenaPage";
import { UserRole } from "./types/quizarena";
import { AuthLoadingScreen } from "./components/AuthLoadingScreen";

function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function RequireRole({ role, children }: { role: UserRole; children: ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== role) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}

function RequireGuest({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />

      <Route
        path="/login"
        element={
          <RequireGuest>
            <LoginPage />
          </RequireGuest>
        }
      />

      <Route
        path="/register"
        element={
          <RequireGuest>
            <RegisterPage />
          </RequireGuest>
        }
      />

      <Route
        path="/dashboard"
        element={
          <RequireAuth>
            <AppShellLayout>
              <DashboardPage />
            </AppShellLayout>
          </RequireAuth>
        }
      />

      <Route
        path="/builder"
        element={
          <RequireRole role="teacher">
            <AppShellLayout>
              <QuizBuilderPage />
            </AppShellLayout>
          </RequireRole>
        }
      />

      <Route
        path="/builder/:quizId"
        element={
          <RequireRole role="teacher">
            <AppShellLayout>
              <QuizBuilderPage />
            </AppShellLayout>
          </RequireRole>
        }
      />

      <Route
        path="/insights/:quizId"
        element={
          <RequireRole role="teacher">
            <AppShellLayout>
              <QuizInsightsPage />
            </AppShellLayout>
          </RequireRole>
        }
      />

      <Route
        path="/arena/:quizId"
        element={
          <RequireRole role="student">
            <AppShellLayout hideFooter showReadingProgress={false}>
              <TimedArenaPage />
            </AppShellLayout>
          </RequireRole>
        }
      />

      <Route
        path="/leaderboard"
        element={
          <RequireAuth>
            <AppShellLayout>
              <LeaderboardPage />
            </AppShellLayout>
          </RequireAuth>
        }
      />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <I18nProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </I18nProvider>
    </ErrorBoundary>
  );
}

export default App;
