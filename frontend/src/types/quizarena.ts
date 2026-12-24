export type UserRole = "teacher" | "student";
export type QuestionDifficulty = "easy" | "medium" | "hard";
export type QuizStatus = "draft" | "published" | "closed";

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
  status?: QuizStatus;
  difficulty?: QuestionDifficulty;
  createdBy: string;
  createdById?: string;
  coverImageUrl?: string | null;
  createdAt?: string;
}

export interface QuestionOption {
  id: string;
  label: string;
}

/**
 * Authoring DTO — used ONLY in Teacher builder & import flows.
 */
export interface AuthorQuestionInput {
  id?: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  weight: number;
  difficulty?: QuestionDifficulty;
  explanation?: string;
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
  difficulty?: QuestionDifficulty;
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

export interface AttemptCorrectionItem {
  questionId: string;
  prompt: string;
  selectedOptionId: string | null;
  correctOptionId: string;
  options: QuestionOption[];
  isCorrect: boolean;
  pointsAwarded: number;
  maxPoints: number;
  explanation?: string;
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
  status: "submitted" | "expired_auto_submitted" | "expired";
  submittedAt: string;
  correctionAvailable?: boolean;
  correction?: AttemptCorrectionItem[] | null;
}

export interface StudentAttemptRecord {
  attemptId: string;
  quizId: string;
  quizTitle: string;
  category: string;
  earnedPoints: number;
  maxPoints: number;
  percentage: number;
  correctCount: number;
  totalQuestions: number;
  durationSeconds: number;
  status: "submitted" | "expired_auto_submitted" | "expired";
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
  difficulty?: QuestionDifficulty;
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
