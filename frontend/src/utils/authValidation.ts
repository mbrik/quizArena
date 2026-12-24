import type { RegistrationRequest } from "../types/auth";

export type RegistrationErrors = Partial<
  Record<"fullName" | "email" | "password" | "role" | "invitationCode", string>
>;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}

export function validateRegistration(data: RegistrationRequest): RegistrationErrors {
  const errors: RegistrationErrors = {};

  const fullName = data.fullName.trim();

  if (fullName.length < 2 || fullName.length > 100) {
    errors.fullName = "Full name must contain between 2 and 100 characters.";
  }

  if (!isValidEmail(data.email)) {
    errors.email = "Please enter a valid email address.";
  }

  if (data.password.length < 8 || data.password.length > 128) {
    errors.password = "Password must contain between 8 and 128 characters.";
  }

  if (data.role !== "student" && data.role !== "teacher") {
    errors.role = "Please select a valid account role.";
  }

  if (data.role === "teacher" && !data.invitationCode.trim()) {
    errors.invitationCode = "A teacher invitation code is required.";
  }

  return errors;
}
