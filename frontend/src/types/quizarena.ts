export type UserRole = "teacher" | "student";

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export interface AuthSession {
  accessToken: string;
  user: User;
}

export interface QuizSummary {
  id: string;
  title: string;
  description: string;
  category: string;
  durationSeconds: number;
  questionCount: number;
  totalPoints: number;
  isPublished: boolean;
  createdBy: string;
  coverImageUrl?: string;
}

export interface QuestionOption {
  id: string;
  label: string;
}

/**
 * Authoring DTO — used ONLY in Teacher builder & import flows.
 */
export interface AuthorQuestionInput {
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  weight: number;
  imageUrl?: string;
}

/**
 * Timed Arena DTO — intentionally omits any correct answer key
 * so students cannot inspect correct answers in Network/DevTools.
 */
export interface ArenaQuestion {
  id: string;
  prompt: string;
  options: QuestionOption[];
  weight: number;
  imageUrl?: string;
}

export interface AttemptStartResponse {
  attemptId: string;
  quizId: string;
  quizTitle: string;
  startedAt: string;
  expiresAt: string;
  serverTimeUtc: string;
  durationSeconds: number;
  questions: ArenaQuestion[];
}

export interface AttemptSubmitPayload {
  answers: Record<string, string>;
}

export interface AttemptResult {
  attemptId: string;
  quizId: string;
  quizTitle: string;
  earnedPoints: number;
  maxPoints: number;
  percentage: number;
  correctCount: number;
  totalQuestions: number;
  durationSeconds: number;
  status: "submitted" | "expired_auto_submitted";
  submittedAt: string;
}

export interface RejectedImportRow {
  rowNumber: number;
  rawPreview: string;
  reasons: string[];
}

export interface DirtyImportReport {
  sourceFormat: "csv" | "json";
  totalRows: number;
  importedCount: number;
  rejectedCount: number;
  importedQuestions: AuthorQuestionInput[];
  rejectedRows: RejectedImportRow[];
}

export interface OpenTdbImportRequest {
  amount: number;
  categoryId?: number;
  difficulty?: "easy" | "medium" | "hard";
  simulateDowntime?: boolean;
}

export interface OpenTdbImportResponse {
  importedCount: number;
  cached: boolean;
  source: "opentdb" | "cache";
  questions: AuthorQuestionInput[];
}

export interface LeaderboardEntry {
  rank: number;
  studentId: string;
  studentName: string;
  quizId: string;
  quizTitle: string;
  weightedScore: number;
  maxPoints: number;
  accuracyPercent: number;
  completionSeconds: number;
  submittedAt: string;
}

export interface HealthStatus {
  status: string;
  service: string;
  version: string;
  environment: string;
  database_configured: boolean;
  server_time_utc: string;
}

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "EXTERNAL_API_DOWN"
  | "SERVER_ERROR"
  | "NETWORK_ERROR";

export class ApiClientError extends Error {
  status: number;
  code: ApiErrorCode;
  details?: string;

  constructor(status: number, code: ApiErrorCode, message: string, details?: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
