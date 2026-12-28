import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { BookOpen, GraduationCap } from "lucide-react";
import { AuthLayout } from "../layouts/AuthLayout";
import { Input } from "../components/ui/Input";
import { PasswordInput } from "../components/ui/PasswordInput";
import { Button } from "../components/ui/Button";
import { ScrollProgressBar } from "../components/ui/ScrollProgressBar";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../lib/i18n";
import { ApiError } from "../services/api/errors";
import { demoAccounts } from "../config/demoAccounts";
import { isMockModeEnabled } from "../lib/api";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const { login, sessionError } = useAuth();
  const { t } = useI18n();

  const registrationState = location.state as {
    registered?: boolean;
    email?: string;
  } | null;

  const [email, setEmail] = useState(registrationState?.email ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const showDemoAccounts = import.meta.env.DEV && isMockModeEnabled();

  function fillDemoAccount(account: keyof typeof demoAccounts) {
    const demo = demoAccounts[account];

    setEmail(demo.email);
    setPassword(demo.password);
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setError("");

    if (!email.trim() || !password) {
      setError(t.auth.errMissingFields);
      return;
    }

    try {
      setLoading(true);

      await login(email.trim(), password);

      navigate("/dashboard", { replace: true });
    } catch (caughtError) {
      if (caughtError instanceof ApiError) {
        if (caughtError.status === 401) {
          setError(t.auth.errInvalidCreds);
        } else if (
          caughtError.code === "NETWORK_ERROR" ||
          caughtError.code === "TIMEOUT"
        ) {
          setError(t.auth.errNetwork);
        } else {
          setError(caughtError.message);
        }
      } else {
        setError(t.auth.errLoginFailed);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <ScrollProgressBar />
      <AuthLayout>
        <div className="mb-9">
          <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-[42px]">
            {t.auth.loginTitle}
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-muted">
            {t.auth.loginSubtitle}
          </p>
        </div>

        {registrationState?.registered && (
          <p
            role="status"
            className="mb-5 rounded-md bg-sage/50 px-4 py-3 text-sm text-forest"
          >
            {t.auth.registeredSuccess}
          </p>
        )}

        {sessionError && (
          <p
            role="alert"
            className="mb-5 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {sessionError}
          </p>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <Input
            label={t.auth.emailLabel}
            name="email"
            type="email"
            autoComplete="email"
            dir="ltr"
            placeholder={t.auth.emailPlaceholder}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <PasswordInput
            label={t.auth.passwordLabel}
            name="password"
            autoComplete="current-password"
            placeholder={t.auth.passwordPlaceholder}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          {error && (
            <p
              role="alert"
              className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          <Button type="submit" loading={loading} className="mt-2 w-full">
            {loading ? t.auth.loggingIn : t.auth.loginBtn}
          </Button>
        </form>

        {showDemoAccounts && (
          <div className="mt-7">
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-border" />

              <span className="text-xs text-muted">{t.auth.tryDemo}</span>

              <div className="h-px flex-1 bg-border" />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={() => fillDemoAccount("student")}
                className="flex flex-col items-start gap-2 rounded-lg border border-border p-3 text-start transition-colors hover:border-forest hover:bg-sage/30 disabled:opacity-50"
              >
                <BookOpen size={20} className="text-forest" aria-hidden="true" />

                <span className="text-sm font-semibold text-ink">
                  {t.auth.studentDemo}
                </span>

                <span className="text-xs text-muted">{t.auth.studentDemoDesc}</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => fillDemoAccount("teacher")}
                className="flex flex-col items-start gap-2 rounded-lg border border-border p-3 text-start transition-colors hover:border-forest hover:bg-sage/30 disabled:opacity-50"
              >
                <GraduationCap size={20} className="text-forest" aria-hidden="true" />

                <span className="text-sm font-semibold text-ink">
                  {t.auth.teacherDemo}
                </span>

                <span className="text-xs text-muted">{t.auth.teacherDemoDesc}</span>
              </button>
            </div>

            <p className="mt-3 text-center text-xs text-muted">{t.auth.demoNote}</p>
          </div>
        )}

        <p className="mt-8 text-center text-sm text-muted">
          {t.auth.noAccount}{" "}
          <Link
            to="/register"
            className="font-semibold text-ink underline-offset-4 hover:underline"
          >
            {t.auth.createAccountLink}
          </Link>
        </p>
      </AuthLayout>
    </>
  );
}
