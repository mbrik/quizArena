import type { User } from "../types/quizarena";

type DisplayableUser = Partial<Pick<User, "id" | "fullName" | "email" | "role">> | null;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HONORIFIC_PATTERN = /^(prof\.|dr\.|mr\.|mrs\.|ms\.|m\.|mme\.?)\s+/i;

function hasLetters(value: string): boolean {
  return /\p{L}/u.test(value);
}

function isIdLike(value: string, userId?: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (userId && trimmed.toLowerCase() === userId.trim().toLowerCase()) return true;
  if (/^\d+$/.test(trimmed)) return true;
  if (UUID_PATTERN.test(trimmed)) return true;
  if (!hasLetters(trimmed)) return true;
  return false;
}

function roleFallback(role?: User["role"]): string {
  return role === "teacher" ? "Teacher" : "Student";
}

function deriveNameFromEmail(email?: string): string | null {
  if (typeof email !== "string" || !email.includes("@")) return null;
  const localPart = email.split("@")[0] ?? "";
  const parts = localPart
    .split(/[._\-+]+/)
    .map((part) => part.replace(/\d+/g, "").trim())
    .filter((part) => part.length > 0 && hasLetters(part));

  if (parts.length === 0) return null;

  return parts
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function extractLetterTokens(name: string): string[] {
  return name
    .replace(HONORIFIC_PATTERN, "")
    .trim()
    .split(/\s+/)
    .filter((token) => hasLetters(token));
}

function firstLetter(token: string): string {
  const match = token.match(/\p{L}/u);
  return match ? match[0].toUpperCase() : "";
}

/**
 * Returns a clean, human-readable full name for UI surfaces.
 * Never returns raw numeric IDs or UUIDs.
 */
export function getDisplayFullName(user: DisplayableUser | undefined): string {
  if (!user) return "Student";
  const rawName = typeof user.fullName === "string" ? user.fullName.trim() : "";
  if (rawName && !isIdLike(rawName, user.id)) {
    return rawName;
  }
  return deriveNameFromEmail(user.email) ?? roleFallback(user.role);
}

/**
 * Returns a friendly first name for greetings (e.g. "Welcome back, Yasmine.").
 * Falls back cleanly to "Student" or "Teacher" if no alphabetic name exists.
 */
export function getDisplayFirstName(user: DisplayableUser | undefined): string {
  const fullName = getDisplayFullName(user);
  const tokens = extractLetterTokens(fullName);
  return tokens[0] ?? roleFallback(user?.role);
}

/**
 * Returns 1-2 uppercase alphabetic initials for user avatars.
 * Never produces numeric initials such as "75" or "752".
 */
export function getUserInitials(user: DisplayableUser | undefined): string {
  const fullName = getDisplayFullName(user);
  const tokens = extractLetterTokens(fullName);

  if (tokens.length === 0) {
    return user?.role === "teacher" ? "TC" : "ST";
  }

  if (tokens.length === 1) {
    const letters = tokens[0].match(/\p{L}/gu) ?? [];
    const initials = letters.slice(0, 2).join("").toUpperCase();
    return initials || (user?.role === "teacher" ? "TC" : "ST");
  }

  const first = firstLetter(tokens[0]);
  const last = firstLetter(tokens[tokens.length - 1]);
  return `${first}${last}` || (user?.role === "teacher" ? "TC" : "ST");
}
