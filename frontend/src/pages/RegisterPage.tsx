import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { AuthLayout } from "../layouts/AuthLayout";
import { Input } from "../components/ui/Input";
import { PasswordInput } from "../components/ui/PasswordInput";
import { Button } from "../components/ui/Button";
import { RoleSelector } from "../components/ui/RoleSelector";

import { useAuth } from "../context/AuthContext";
import { useI18n } from "../lib/i18n";
import { ApiError } from "../services/api/errors";

import type { UserRole } from "../types/quizarena";
import type { RegistrationRequest } from "../types/auth";

import { normalizeEmail, validateRegistration } from "../utils/authValidation";

interface RegisterForm {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  role: UserRole;
  invitationCode: string;
}

type FormErrors = Partial<Record<keyof RegisterForm, string>>;

export function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const { t } = useI18n();

  const [form, setForm] = useState<RegisterForm>({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    role: "student",
    invitationCode: "",
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function updateField<K extends keyof RegisterForm>(field: K, value: RegisterForm[K]) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));

    setError("");
  }

  function changeRole(role: UserRole) {
    setForm((previous) => ({
      ...previous,
      role,
      invitationCode: "",
    }));

    setErrors((previous) => ({
      ...previous,
      role: undefined,
      invitationCode: undefined,
    }));

    setError("");
  }

  function buildPayload(): RegistrationRequest {
    const commonFields = {
      fullName: form.fullName.trim(),
      email: normalizeEmail(form.email),
      password: form.password,
    };

    if (form.role === "teacher") {
      return {
        ...commonFields,
        role: "teacher",
        invitationCode: form.invitationCode.trim(),
      };
    }

    return {
      ...commonFields,
      role: "student",
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setError("");

    const payload = buildPayload();

    const validationErrors: FormErrors = validateRegistration(payload);

    if (!form.confirmPassword || form.password !== form.confirmPassword) {
      validationErrors.confirmPassword = "Passwords do not match.";
    }

    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    try {
      setLoading(true);

      await register(payload);

      navigate("/login", {
        replace: true,
        state: {
          registered: true,
          email: payload.email,
        },
      });
    } catch (caughtError) {
      if (caughtError instanceof ApiError) {
        switch (caughtError.code) {
          case "EMAIL_ALREADY_EXISTS":
            setErrors({
              email: "An account with this email already exists.",
            });
            break;

          case "INVALID_INVITATION_CODE":
            setErrors({
              invitationCode: "This invitation code is invalid, expired or already used.",
            });
            break;

          case "NETWORK_ERROR":
          case "TIMEOUT":
            setError("Unable to reach the server. Please try again.");
            break;

          case "TOO_MANY_REQUESTS":
            setError("Too many requests. Please try again later.");
            break;

          default:
            setError(caughtError.message);
        }
      } else {
        setError("Unable to create your account. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <div className="mb-8">
        <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-[42px]">
          {t.auth.registerTitle}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-muted">
          {t.auth.registerSubtitle}
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <RoleSelector value={form.role} onChange={changeRole} disabled={loading} />

        <Input
          label={t.auth.fullNameLabel}
          name="fullName"
          autoComplete="name"
          placeholder={t.auth.fullNamePlaceholder}
          value={form.fullName}
          error={errors.fullName}
          onChange={(event) => updateField("fullName", event.target.value)}
          disabled={loading}
          required
        />

        <Input
          label={t.auth.emailLabel}
          name="email"
          type="email"
          autoComplete="email"
          dir="ltr"
          placeholder={t.auth.emailPlaceholder}
          value={form.email}
          error={errors.email}
          onChange={(event) => updateField("email", event.target.value)}
          disabled={loading}
          required
        />

        {form.role === "teacher" && (
          <div>
            <Input
              label={t.auth.invitationLabel}
              name="invitationCode"
              dir="ltr"
              placeholder={t.auth.invitationPlaceholder}
              value={form.invitationCode}
              error={errors.invitationCode}
              onChange={(event) => updateField("invitationCode", event.target.value)}
              autoComplete="off"
              disabled={loading}
              required
            />

            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              {t.auth.invitationHint}
            </p>
          </div>
        )}

        <PasswordInput
          label={t.auth.passwordLabel}
          name="password"
          autoComplete="new-password"
          placeholder={t.auth.newPasswordPlaceholder}
          value={form.password}
          error={errors.password}
          onChange={(event) => updateField("password", event.target.value)}
          disabled={loading}
          required
        />

        <PasswordInput
          label={t.auth.confirmPasswordLabel}
          name="confirmPassword"
          autoComplete="new-password"
          placeholder={t.auth.confirmPasswordPlaceholder}
          value={form.confirmPassword}
          error={errors.confirmPassword}
          onChange={(event) => updateField("confirmPassword", event.target.value)}
          disabled={loading}
          required
        />

        {error && (
          <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <Button type="submit" loading={loading} className="mt-3 w-full">
          {loading
            ? t.auth.creatingAccount
            : form.role === "teacher"
              ? t.auth.createTeacherBtn
              : t.auth.createStudentBtn}
        </Button>
      </form>

      <p className="mt-7 text-center text-sm text-muted">
        {t.auth.hasAccount}{" "}
        <Link
          to="/login"
          className="font-semibold text-ink underline-offset-4 hover:underline"
        >
          {t.navLogin}
        </Link>
      </p>
    </AuthLayout>
  );
}
