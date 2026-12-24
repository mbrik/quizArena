import {
  ApiClientError,
  ArenaQuestion,
  AttemptCorrectionItem,
  AttemptResult,
  AttemptStartResponse,
  AttemptSubmitPayload,
  AuthSession,
  AuthorQuestionInput,
  DirtyImportReport,
  HealthStatus,
  LeaderboardEntry,
  OpenTdbImportRequest,
  OpenTdbImportResponse,
  QuestionDifficulty,
  QuizSummary,
  RejectedImportRow,
  StudentAttemptRecord,
  UserRole,
} from "../types/quizarena";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
).replace(/\/+$/, "");

const COLD_START_THRESHOLD_MS = Number(
  import.meta.env.VITE_COLD_START_THRESHOLD_MS || 2500,
);

const MODE_STORAGE_KEY = "quizarena_use_mock";
const TOKEN_STORAGE_KEY = "quizarena_token";
const RECENT_ATTEMPTS_KEY = "quizarena_recent_attempts";

type ColdStartListener = (isWaking: boolean, endpoint?: string) => void;
const coldStartListeners = new Set<ColdStartListener>();

export function subscribeColdStart(listener: ColdStartListener): () => void {
  coldStartListeners.add(listener);
  return () => {
    coldStartListeners.delete(listener);
  };
}

function notifyColdStart(isWaking: boolean, endpoint?: string): void {
  coldStartListeners.forEach((fn) => fn(isWaking, endpoint));
}

export function isMockModeEnabled(): boolean {
  const override = localStorage.getItem(MODE_STORAGE_KEY);
  if (override === "true") return true;
  if (override === "false") return false;
  return String(import.meta.env.VITE_USE_MOCK ?? "true").toLowerCase() !== "false";
}

export function setMockModeOverride(useMock: boolean): void {
  localStorage.setItem(MODE_STORAGE_KEY, String(useMock));
}

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

function extractErrorDetail(body: unknown): string | undefined {
  if (!body || typeof body !== "object") return undefined;
  const record = body as Record<string, unknown>;
  const detail = record.detail ?? record.message;
  if (typeof detail === "string") return detail;
  if (detail && typeof detail === "object" && !Array.isArray(detail)) {
    const structured = detail as { message?: unknown; code?: unknown };
    if (typeof structured.message === "string") return structured.message;
    if (typeof structured.code === "string") return structured.code;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as { msg?: unknown; loc?: unknown };
    if (typeof first?.msg === "string") return first.msg;
  }
  return undefined;
}

function mapHttpError(status: number, detail?: string): ApiClientError {
  switch (status) {
    case 400:
    case 422:
      return new ApiClientError(
        status,
        "BAD_REQUEST",
        detail || "Invalid request. Please review the entered fields.",
      );
    case 401:
      return new ApiClientError(
        status,
        "UNAUTHORIZED",
        detail || "Session expired or invalid credentials. Please log in again.",
      );
    case 403:
      return new ApiClientError(
        status,
        "FORBIDDEN",
        detail || "Access denied: your account role cannot perform this action.",
      );
    case 404:
      return new ApiClientError(status, "NOT_FOUND", detail || "Resource not found.");
    case 409:
      return new ApiClientError(
        status,
        "CONFLICT",
        detail ||
          "Conflict detected (attempt already submitted, deadline passed, or duplicate resource).",
      );
    case 502:
    case 503:
    case 504:
      return new ApiClientError(
        status,
        "EXTERNAL_API_DOWN",
        detail ||
          "External service temporarily unavailable (server waking up or Open Trivia DB offline).",
      );
    default:
      return new ApiClientError(
        status,
        "SERVER_ERROR",
        detail || "Internal server error. Please try again in a moment.",
      );
  }
}

async function liveRequest<T>(
  path: string,
  options: RequestInit = {},
  timeoutMs = 35000,
): Promise<T> {
  const controller = new AbortController();
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);

  const slowTimer = window.setTimeout(() => {
    notifyColdStart(true, path);
  }, COLD_START_THRESHOLD_MS);

  const abortTimer = window.setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });

    if (!response.ok) {
      let detail: string | undefined;
      try {
        const body: unknown = await response.json();
        detail = extractErrorDetail(body);
      } catch {
        detail = undefined;
      }
      throw mapHttpError(response.status, detail);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiClientError(
        504,
        "EXTERNAL_API_DOWN",
        "The server took too long to respond (timeout). Please retry shortly.",
      );
    }
    throw new ApiClientError(
      0,
      "NETWORK_ERROR",
      "Unable to reach the API. Check your connection or switch to Mock mode.",
    );
  } finally {
    window.clearTimeout(slowTimer);
    window.clearTimeout(abortTimer);
    notifyColdStart(false, path);
  }
}

/* ============================================================================
 * Mock Data Store (mirrors API_CONTRACT.md v1.2 for standalone frontend demos)
 * ============================================================================ */

interface MockStoredQuestion {
  id: string;
  prompt: string;
  options: { id: string; label: string }[];
  correctOptionId: string;
  weight: number;
  difficulty: QuestionDifficulty;
  explanation?: string;
  imageUrl?: string;
}

interface MockStoredQuiz extends QuizSummary {
  questions: MockStoredQuestion[];
}

interface MockActiveAttempt {
  attemptId: string;
  quizId: string;
  startedAtMs: number;
  expiresAtMs: number;
  submitted: boolean;
}

const seedMockQuizzes: MockStoredQuiz[] = [
  {
    id: "quiz-gl-2026",
    title: "Software Engineering & Web Architecture",
    description:
      "Timed assessment covering REST APIs, UML modeling, CI/CD pipelines, and server-enforced anti-cheat timing.",
    category: "Software Engineering",
    durationSeconds: 180,
    questionCount: 4,
    totalPoints: 10,
    isPublished: true,
    status: "published",
    difficulty: "medium",
    createdBy: "Prof. Amine Benali",
    createdAt: "2026-12-18T10:00:00Z",
    questions: [
      {
        id: "q-1",
        prompt:
          "Why must the countdown timer for an online assessment be enforced on the server?",
        options: [
          { id: "a", label: "To reduce browser memory consumption during exams" },
          {
            id: "b",
            label:
              "Because a client can manipulate the local system clock or bypass browser JavaScript",
          },
          { id: "c", label: "Because JavaScript lacks a built-in Date object" },
          { id: "d", label: "Only to display the user's UTC timezone offset" },
        ],
        correctOptionId: "b",
        weight: 3,
        difficulty: "medium",
        explanation:
          "Client-side timers are display conveniences only. The backend must persist started_at and expires_at in UTC and validate submissions against server time.",
      },
      {
        id: "q-2",
        prompt:
          "Which HTTP status code is most appropriate when a student submits the same attempt twice?",
        options: [
          { id: "a", label: "200 OK" },
          { id: "b", label: "301 Moved Permanently" },
          { id: "c", label: "409 Conflict" },
          { id: "d", label: "418 I'm a teapot" },
        ],
        correctOptionId: "c",
        weight: 2,
        difficulty: "easy",
        explanation:
          "409 Conflict clearly communicates that the request conflicts with the current terminal state of the attempt resource.",
      },
      {
        id: "q-3",
        prompt:
          "On Render's free tier, why should uploaded question images never be stored on the local server filesystem?",
        options: [
          {
            id: "a",
            label:
              "The container filesystem is ephemeral and wiped on every restart or redeploy",
          },
          { id: "b", label: "Render blocks PNG and WebP image files" },
          { id: "c", label: "PostgreSQL does not allow external HTTPS URLs" },
          { id: "d", label: "React cannot render images hosted on external CDNs" },
        ],
        correctOptionId: "a",
        weight: 3,
        difficulty: "medium",
        explanation:
          "Ephemeral disks lose all local files on sleep/restart. External object storage or Cloudinary HTTPS URLs ensure durable media.",
      },
      {
        id: "q-4",
        prompt:
          "In a GitHub Actions CI pipeline for a Python FastAPI backend, which tool checks consistent code formatting?",
        options: [
          { id: "a", label: "ESLint" },
          { id: "b", label: "Black (--check)" },
          { id: "c", label: "Tailwind CLI" },
          { id: "d", label: "Vite preview" },
        ],
        correctOptionId: "b",
        weight: 2,
        difficulty: "easy",
        explanation:
          "Running `black --check .` verifies Python formatting without mutating files in CI.",
      },
    ],
  },
  {
    id: "quiz-sql-perf",
    title: "PostgreSQL Indexing & Concurrency",
    description:
      "Query planning for weighted leaderboards, foreign key integrity, and row-level locking under concurrent submits.",
    category: "Databases",
    durationSeconds: 150,
    questionCount: 3,
    totalPoints: 7,
    isPublished: true,
    status: "published",
    difficulty: "hard",
    createdBy: "Prof. Amine Benali",
    createdAt: "2026-12-19T14:30:00Z",
    questions: [
      {
        id: "q-sql-1",
        prompt:
          "Which composite index best accelerates a per-quiz leaderboard ordered by score descending and completion duration ascending?",
        options: [
          {
            id: "a",
            label: "INDEX (quiz_id, weighted_score DESC, duration_seconds ASC)",
          },
          { id: "b", label: "INDEX (student_email)" },
          { id: "c", label: "INDEX (created_at)" },
          { id: "d", label: "Indexes have no effect on ORDER BY clauses in PostgreSQL" },
        ],
        correctOptionId: "a",
        weight: 3,
        difficulty: "hard",
        explanation:
          "Matching the filter column (quiz_id) followed by exact sort keys allows an index scan without an expensive in-memory sort.",
      },
      {
        id: "q-sql-2",
        prompt:
          "Which SQL constraint guarantees that a student cannot hold two separate attempts for the same quiz?",
        options: [
          { id: "a", label: "NOT NULL (student_id, quiz_id)" },
          { id: "b", label: "UNIQUE (student_id, quiz_id)" },
          { id: "c", label: "CHECK (student_id <> quiz_id)" },
          { id: "d", label: "DEFAULT gen_random_uuid()" },
        ],
        correctOptionId: "b",
        weight: 2,
        difficulty: "easy",
        explanation:
          "A composite UNIQUE constraint enforces the invariant atomically even under concurrent POST requests.",
      },
      {
        id: "q-sql-3",
        prompt:
          "What does row-level locking (`SELECT ... FOR UPDATE`) protect against during attempt submission?",
        options: [
          { id: "a", label: "CSS layout shift in the browser" },
          { id: "b", label: "Race conditions from simultaneous double-submit requests" },
          { id: "c", label: "Slow DNS lookups on external CDNs" },
          { id: "d", label: "Missing CORS preflight headers" },
        ],
        correctOptionId: "b",
        weight: 2,
        difficulty: "medium",
        explanation:
          "Locking the attempt row serializes concurrent transactions so only the first transitions status from in_progress to submitted.",
      },
    ],
  },
  {
    id: "quiz-algo-foundations",
    title: "Algorithms & Data Structures",
    description:
      "Asymptotic complexity, balanced search trees, stacks, queues, and graph traversal fundamentals.",
    category: "Computer Science",
    durationSeconds: 180,
    questionCount: 3,
    totalPoints: 6,
    isPublished: true,
    status: "published",
    difficulty: "easy",
    createdBy: "Prof. Amine Benali",
    createdAt: "2026-12-20T09:15:00Z",
    questions: [
      {
        id: "q-alg-1",
        prompt:
          "Which data structure operates strictly on a Last-In, First-Out (LIFO) discipline?",
        options: [
          { id: "a", label: "Queue" },
          { id: "b", label: "Stack" },
          { id: "c", label: "Priority Heap" },
          { id: "d", label: "Hash Map" },
        ],
        correctOptionId: "b",
        weight: 2,
        difficulty: "easy",
        explanation: "A stack pushes and pops elements from the same top end (LIFO).",
      },
      {
        id: "q-alg-2",
        prompt:
          "What is the worst-case time complexity of searching a balanced binary search tree (AVL / Red-Black) with n nodes?",
        options: [
          { id: "a", label: "O(1)" },
          { id: "b", label: "O(log n)" },
          { id: "c", label: "O(n)" },
          { id: "d", label: "O(n log n)" },
        ],
        correctOptionId: "b",
        weight: 2,
        difficulty: "medium",
        explanation:
          "Self-balancing trees keep height bounded by O(log n), guaranteeing logarithmic lookup.",
      },
      {
        id: "q-alg-3",
        prompt:
          "Which graph traversal algorithm guarantees finding the shortest path (in edge count) in an unweighted graph?",
        options: [
          { id: "a", label: "Depth-First Search (DFS)" },
          { id: "b", label: "Breadth-First Search (BFS)" },
          { id: "c", label: "Topological Sort" },
          { id: "d", label: "Kruskal's Algorithm" },
        ],
        correctOptionId: "b",
        weight: 2,
        difficulty: "easy",
        explanation:
          "BFS explores vertices level by level, so the first time it reaches a node it has used the fewest edges.",
      },
    ],
  },
  {
    id: "quiz-draft-security",
    title: "Application Security & JWT Hardening",
    description:
      "Draft midterm covering password hashing with Argon2, RBAC guards, and OWASP API Top 10 mitigations.",
    category: "Security",
    durationSeconds: 240,
    questionCount: 2,
    totalPoints: 5,
    isPublished: false,
    status: "draft",
    difficulty: "hard",
    createdBy: "Prof. Amine Benali",
    createdAt: "2026-12-22T16:45:00Z",
    questions: [
      {
        id: "q-sec-1",
        prompt:
          "Why is Argon2id preferred over plain SHA-256 for storing user passwords?",
        options: [
          { id: "a", label: "Argon2id produces shorter strings" },
          {
            id: "b",
            label:
              "Argon2id is memory-hard and salted, resisting GPU brute-force attacks",
          },
          { id: "c", label: "SHA-256 cannot hash UTF-8 passwords" },
          { id: "d", label: "Argon2id allows decrypting the original password" },
        ],
        correctOptionId: "b",
        weight: 3,
        difficulty: "hard",
        explanation:
          "Fast hashes like SHA-256 can be brute-forced at billions of guesses/sec on GPUs, whereas Argon2id enforces memory and time cost.",
      },
      {
        id: "q-sec-2",
        prompt:
          "Where must role-based access control (RBAC) be authoritatively enforced?",
        options: [
          { id: "a", label: "Only inside React route guards" },
          { id: "b", label: "Only by hiding buttons in CSS" },
          { id: "c", label: "On every protected backend API endpoint" },
          { id: "d", label: "Inside browser localStorage flags" },
        ],
        correctOptionId: "c",
        weight: 2,
        difficulty: "medium",
        explanation:
          "Frontend guards improve UX, but any user can call the API directly; the backend must always verify JWT roles and ownership.",
      },
    ],
  },
];

const MOCK_QUIZZES_STORAGE_KEY = "quizarena_mock_quizzes_v1";

function loadMockQuizzes(): MockStoredQuiz[] {
  try {
    const raw = localStorage.getItem(MOCK_QUIZZES_STORAGE_KEY);

    if (raw) {
      const parsed: unknown = JSON.parse(raw);

      if (Array.isArray(parsed)) {
        return parsed as MockStoredQuiz[];
      }
    }
  } catch {
    console.warn("Unable to load stored mock quizzes.");
  }

  return structuredClone(seedMockQuizzes);
}

const mockQuizzes = loadMockQuizzes();

function persistMockQuizzes(): void {
  localStorage.setItem(MOCK_QUIZZES_STORAGE_KEY, JSON.stringify(mockQuizzes));
}

async function requireOwnedMockQuiz(quizId: string): Promise<MockStoredQuiz> {
  const { mockIdentity } = await import("../services/mock/identity.mock");

  const teacher = await mockIdentity.requireRole("teacher");

  const quiz = mockQuizzes.find((item) => item.id === quizId);

  if (!quiz) {
    throw new ApiClientError(404, "NOT_FOUND", "Quiz not found.");
  }

  if (quiz.createdById !== teacher.id) {
    throw new ApiClientError(403, "FORBIDDEN", "You do not own this quiz.");
  }

  return quiz;
}

const mockLeaderboard: LeaderboardEntry[] = [
  {
    rank: 1,
    studentId: "stu-1",
    studentName: "Yasmine Khelifi",
    quizId: "quiz-gl-2026",
    quizTitle: "Software Engineering & Web Architecture",
    weightedScore: 10,
    maxPoints: 10,
    accuracyPercent: 100,
    completionSeconds: 74,
    submittedAt: "2026-12-21T19:15:00Z",
  },
  {
    rank: 2,
    studentId: "stu-2",
    studentName: "Karim Boudiaf",
    quizId: "quiz-gl-2026",
    quizTitle: "Software Engineering & Web Architecture",
    weightedScore: 10,
    maxPoints: 10,
    accuracyPercent: 100,
    completionSeconds: 98,
    submittedAt: "2026-12-21T19:40:00Z",
  },
  {
    rank: 3,
    studentId: "stu-3",
    studentName: "Lina Mansouri",
    quizId: "quiz-gl-2026",
    quizTitle: "Software Engineering & Web Architecture",
    weightedScore: 8,
    maxPoints: 10,
    accuracyPercent: 75,
    completionSeconds: 82,
    submittedAt: "2026-12-21T20:02:00Z",
  },
  {
    rank: 4,
    studentId: "stu-4",
    studentName: "Sami Benmoussa",
    quizId: "quiz-gl-2026",
    quizTitle: "Software Engineering & Web Architecture",
    weightedScore: 7,
    maxPoints: 10,
    accuracyPercent: 75,
    completionSeconds: 116,
    submittedAt: "2026-12-22T11:10:00Z",
  },
  {
    rank: 5,
    studentId: "stu-1",
    studentName: "Yasmine Khelifi",
    quizId: "quiz-sql-perf",
    quizTitle: "PostgreSQL Indexing & Concurrency",
    weightedScore: 7,
    maxPoints: 7,
    accuracyPercent: 100,
    completionSeconds: 51,
    submittedAt: "2026-12-22T15:20:00Z",
  },
  {
    rank: 6,
    studentId: "stu-5",
    studentName: "Ines Haddad",
    quizId: "quiz-sql-perf",
    quizTitle: "PostgreSQL Indexing & Concurrency",
    weightedScore: 5,
    maxPoints: 7,
    accuracyPercent: 67,
    completionSeconds: 68,
    submittedAt: "2026-12-22T16:05:00Z",
  },
  {
    rank: 7,
    studentId: "stu-2",
    studentName: "Karim Boudiaf",
    quizId: "quiz-algo-foundations",
    quizTitle: "Algorithms & Data Structures",
    weightedScore: 6,
    maxPoints: 6,
    accuracyPercent: 100,
    completionSeconds: 44,
    submittedAt: "2026-12-23T09:12:00Z",
  },
];

const activeMockAttempts = new Map<string, MockActiveAttempt>();

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function isValidHttpsUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function loadStoredAttempts(): StudentAttemptRecord[] {
  try {
    const raw = localStorage.getItem(RECENT_ATTEMPTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StudentAttemptRecord[]) : [];
  } catch {
    return [];
  }
}

function persistAttemptRecord(record: StudentAttemptRecord): void {
  try {
    const current = loadStoredAttempts().filter(
      (item) => item.attemptId !== record.attemptId,
    );
    const next = [record, ...current].slice(0, 20);
    localStorage.setItem(RECENT_ATTEMPTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
}

function computeQuizDifficulty(
  questions: { difficulty?: QuestionDifficulty }[],
): QuestionDifficulty {
  if (questions.length === 0) return "medium";
  const scores: Record<QuestionDifficulty, number> = { easy: 1, medium: 2, hard: 3 };
  const avg =
    questions.reduce((acc, q) => acc + scores[q.difficulty ?? "medium"], 0) /
    questions.length;
  if (avg < 1.5) return "easy";
  if (avg > 2.4) return "hard";
  return "medium";
}

function validateQuestionCandidate(
  rowNumber: number,
  rawPreview: string,
  candidate: Partial<{
    prompt: string;
    options: string[];
    correctIndex: number;
    weight: number;
    difficulty?: string;
    imageUrl?: string;
  }>,
): { valid?: AuthorQuestionInput; rejected?: RejectedImportRow } {
  const reasons: string[] = [];
  const prompt = String(candidate.prompt ?? "").trim();
  if (prompt.length < 5) {
    reasons.push("Prompt is empty or too short (< 5 characters)");
  }

  const options = (candidate.options ?? []).map((o) => String(o ?? "").trim());
  if (options.length !== 4 || options.some((o) => o.length === 0)) {
    reasons.push("Exactly 4 non-empty options are required");
  } else if (new Set(options.map((o) => o.toLowerCase())).size < 4) {
    reasons.push("Duplicate options detected");
  }

  const correctIndex = Number(candidate.correctIndex);
  if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
    reasons.push("Invalid correct answer index (expected 0 to 3)");
  }

  const weight = Number(candidate.weight);
  if (!Number.isFinite(weight) || weight <= 0 || weight > 20) {
    reasons.push("Invalid weight (expected a number between 1 and 20)");
  }

  const imageUrl = candidate.imageUrl?.trim();
  if (imageUrl && !isValidHttpsUrl(imageUrl)) {
    reasons.push("Invalid image URL (external HTTPS / Cloudinary URL required)");
  }

  const rawDiff = candidate.difficulty?.trim().toLowerCase();
  const difficulty: QuestionDifficulty =
    rawDiff === "easy" || rawDiff === "medium" || rawDiff === "hard" ? rawDiff : "medium";

  if (reasons.length > 0) {
    return { rejected: { rowNumber, rawPreview, reasons } };
  }

  return {
    valid: {
      prompt,
      options: [options[0], options[1], options[2], options[3]],
      correctIndex,
      weight,
      difficulty,
      ...(imageUrl ? { imageUrl } : {}),
    },
  };
}

function mockParseDirtyDataset(
  content: string,
  format: "csv" | "json",
): DirtyImportReport {
  const importedQuestions: AuthorQuestionInput[] = [];
  const rejectedRows: RejectedImportRow[] = [];

  if (format === "json") {
    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      throw new ApiClientError(
        400,
        "BAD_REQUEST",
        "Malformed JSON: unable to parse the submitted content.",
      );
    }
    if (!Array.isArray(parsed)) {
      throw new ApiClientError(
        400,
        "BAD_REQUEST",
        "JSON payload must be an array of question objects.",
      );
    }

    parsed.forEach((item, idx) => {
      const obj = (item && typeof item === "object" ? item : {}) as Record<
        string,
        unknown
      >;
      const result = validateQuestionCandidate(
        idx + 1,
        JSON.stringify(item).slice(0, 140),
        {
          prompt: String(obj.prompt ?? ""),
          options: Array.isArray(obj.options) ? obj.options.map(String) : [],
          correctIndex: Number(obj.correctIndex ?? obj.correct_index),
          weight: Number(obj.weight),
          difficulty: obj.difficulty ? String(obj.difficulty) : undefined,
          imageUrl: obj.imageUrl ? String(obj.imageUrl) : undefined,
        },
      );
      if (result.valid) importedQuestions.push(result.valid);
      if (result.rejected) rejectedRows.push(result.rejected);
    });

    return {
      sourceFormat: "json",
      totalRows: parsed.length,
      importedCount: importedQuestions.length,
      rejectedCount: rejectedRows.length,
      importedQuestions,
      rejectedRows,
    };
  }

  // CSV format: prompt,optA,optB,optC,optD,correctIndex,weight,imageUrl(optional),difficulty(optional)
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    throw new ApiClientError(400, "BAD_REQUEST", "The CSV file is empty.");
  }

  const startIndex = lines[0].toLowerCase().startsWith("prompt,") ? 1 : 0;
  const dataLines = lines.slice(startIndex);

  dataLines.forEach((line, idx) => {
    const rowNumber = idx + startIndex + 1;
    const cols = line.split(",").map((c) => c.trim());
    const result = validateQuestionCandidate(rowNumber, line.slice(0, 140), {
      prompt: cols[0],
      options: [cols[1] ?? "", cols[2] ?? "", cols[3] ?? "", cols[4] ?? ""],
      correctIndex: Number(cols[5]),
      weight: Number(cols[6]),
      imageUrl: cols[7] || undefined,
      difficulty: cols[8] || undefined,
    });
    if (result.valid) importedQuestions.push(result.valid);
    if (result.rejected) rejectedRows.push(result.rejected);
  });

  return {
    sourceFormat: "csv",
    totalRows: dataLines.length,
    importedCount: importedQuestions.length,
    rejectedCount: rejectedRows.length,
    importedQuestions,
    rejectedRows,
  };
}

function toQuizSummary(quiz: MockStoredQuiz): QuizSummary {
  const { questions: _q, ...summary } = quiz;
  void _q;
  return summary;
}

/* ============================================================================
 * Public API Client
 * ============================================================================ */

export const api = {
  async checkHealth(): Promise<HealthStatus> {
    if (isMockModeEnabled()) {
      await delay(160);
      return {
        status: "ok",
        service: "QuizArena Mock API",
        version: "0.2.0-mock",
        environment: "mock",
        database_configured: true,
        server_time_utc: new Date().toISOString(),
      };
    }
    return liveRequest<HealthStatus>("/health", { method: "GET" });
  },

  async login(email: string, password: string): Promise<AuthSession> {
    if (isMockModeEnabled()) {
      await delay(280);
      const normalized = email.trim().toLowerCase();
      if (!normalized || password.length < 4) {
        throw new ApiClientError(
          401,
          "UNAUTHORIZED",
          "Invalid email or password. Try prof.demo@quizarena.edu or student.demo@quizarena.edu.",
        );
      }
      const role: UserRole =
        normalized.includes("prof") || normalized.includes("teacher")
          ? "teacher"
          : "student";
      return {
        accessToken: `mock-jwt-${role}-${Date.now()}`,
        user: {
          id: role === "teacher" ? "usr-teacher-1" : "usr-student-1",
          email: normalized,
          fullName: role === "teacher" ? "Prof. Amine Benali" : "Nadia Zerrouki",
          role,
        },
      };
    }

    return liveRequest<AuthSession>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  async listQuizzes(includeDrafts = false): Promise<QuizSummary[]> {
    if (isMockModeEnabled()) {
      await delay(260);

      const { mockIdentity } = await import("../services/mock/identity.mock");

      const user = await mockIdentity.requireUser();

      if (user.role === "teacher") {
        return mockQuizzes
          .filter(
            (quiz) => quiz.createdById === user.id && (includeDrafts || quiz.isPublished),
          )
          .map(toQuizSummary);
      }

      return mockQuizzes
        .filter((quiz) => quiz.isPublished && quiz.status !== "closed")
        .map(toQuizSummary);
    }

    return liveRequest<QuizSummary[]>("/api/v1/quizzes", {
      method: "GET",
    });
  },

  async getQuiz(quizId: string): Promise<QuizSummary> {
    if (isMockModeEnabled()) {
      await delay(180);

      const { mockIdentity } = await import("../services/mock/identity.mock");

      const user = await mockIdentity.requireUser();

      if (user.role === "teacher") {
        const quiz = await requireOwnedMockQuiz(quizId);

        return toQuizSummary(quiz);
      }

      const quiz = mockQuizzes.find(
        (item) => item.id === quizId && item.isPublished && item.status !== "closed",
      );

      if (!quiz) {
        throw new ApiClientError(404, "NOT_FOUND", "Quiz not found.");
      }

      return toQuizSummary(quiz);
    }

    return liveRequest<QuizSummary>(`/api/v1/quizzes/${quizId}`, { method: "GET" });
  },

  async getQuizQuestions(quizId: string): Promise<AuthorQuestionInput[]> {
    if (isMockModeEnabled()) {
      await delay(200);

      const found = await requireOwnedMockQuiz(quizId);

      return found.questions.map((q) => {
        const correctIdx = Math.max(
          0,
          q.options.findIndex((o) => o.id === q.correctOptionId),
        );
        return {
          id: q.id,
          prompt: q.prompt,
          options: [
            q.options[0]?.label ?? "",
            q.options[1]?.label ?? "",
            q.options[2]?.label ?? "",
            q.options[3]?.label ?? "",
          ],
          correctIndex: correctIdx,
          weight: q.weight,
          difficulty: q.difficulty,
          explanation: q.explanation,
          imageUrl: q.imageUrl,
        };
      });
    }
    return liveRequest<AuthorQuestionInput[]>(`/api/v1/quizzes/${quizId}/questions`, {
      method: "GET",
    });
  },

  async createQuiz(payload: {
    title: string;
    description: string;
    category: string;
    durationSeconds: number;
    isPublished?: boolean;
    coverImageUrl?: string;
    questions: AuthorQuestionInput[];
  }): Promise<QuizSummary> {
    const publish = payload.isPublished ?? false;
    if (isMockModeEnabled()) {
      await delay(340);
      const { mockIdentity } = await import("../services/mock/identity.mock");

      const teacher = await mockIdentity.requireRole("teacher");

      if (!payload.title.trim()) {
        throw new ApiClientError(400, "BAD_REQUEST", "A quiz title is required.");
      }
      if (publish && payload.questions.length === 0) {
        throw new ApiClientError(
          400,
          "BAD_REQUEST",
          "At least one valid question is required to publish a quiz.",
        );
      }
      const id = crypto.randomUUID();
      const totalPoints = payload.questions.reduce((acc, q) => acc + q.weight, 0);
      const created: MockStoredQuiz = {
        id,
        title: payload.title.trim(),
        description: payload.description.trim() || "Assessment authored by instructor.",
        category: payload.category.trim() || "General",
        durationSeconds: payload.durationSeconds,
        questionCount: payload.questions.length,
        totalPoints,
        isPublished: publish,
        status: publish ? "published" : "draft",
        difficulty: computeQuizDifficulty(payload.questions),
        createdBy: teacher.fullName,
        createdById: teacher.id,
        createdAt: new Date().toISOString(),
        coverImageUrl: payload.coverImageUrl,
        questions: payload.questions.map((q, idx) => ({
          id: `${id}-q-${idx + 1}`,
          prompt: q.prompt,
          weight: q.weight,
          difficulty: q.difficulty ?? "medium",
          explanation: q.explanation,
          imageUrl: q.imageUrl,
          options: q.options.map((label, optIdx) => ({
            id: ["a", "b", "c", "d"][optIdx],
            label,
          })),
          correctOptionId: ["a", "b", "c", "d"][q.correctIndex],
        })),
      };
      mockQuizzes.unshift(created);
      persistMockQuizzes();

      return toQuizSummary(created);
    }

    return liveRequest<QuizSummary>("/api/v1/quizzes", {
      method: "POST",
      body: JSON.stringify({
        ...payload,
        isPublished: publish,
        status: publish ? "published" : "draft",
      }),
    });
  },

  async updateQuiz(
    quizId: string,
    payload: {
      title: string;
      description: string;
      category: string;
      durationSeconds: number;
      isPublished: boolean;
      coverImageUrl?: string;
      questions?: AuthorQuestionInput[];
    },
  ): Promise<QuizSummary> {
    if (isMockModeEnabled()) {
      await delay(300);
      await requireOwnedMockQuiz(quizId);

      const idx = mockQuizzes.findIndex((q) => q.id === quizId);
      if (idx === -1) {
        throw new ApiClientError(404, "NOT_FOUND", "Quiz not found.");
      }
      const existing = mockQuizzes[idx];
      const nextQuestions = payload.questions
        ? payload.questions.map((q, qIdx) => ({
            id: q.id ?? `${quizId}-q-${qIdx + 1}-${Date.now()}`,
            prompt: q.prompt,
            weight: q.weight,
            difficulty: q.difficulty ?? "medium",
            explanation: q.explanation,
            imageUrl: q.imageUrl,
            options: q.options.map((label, optIdx) => ({
              id: ["a", "b", "c", "d"][optIdx],
              label,
            })),
            correctOptionId: ["a", "b", "c", "d"][q.correctIndex],
          }))
        : existing.questions;

      const updated: MockStoredQuiz = {
        ...existing,
        title: payload.title.trim(),
        description: payload.description.trim(),
        category: payload.category.trim() || "General",
        durationSeconds: payload.durationSeconds,
        isPublished: payload.isPublished,
        status: payload.isPublished ? "published" : "draft",
        coverImageUrl: payload.coverImageUrl,
        questionCount: nextQuestions.length,
        totalPoints: nextQuestions.reduce((acc, q) => acc + q.weight, 0),
        difficulty: computeQuizDifficulty(nextQuestions),
        questions: nextQuestions,
      };
      mockQuizzes[idx] = updated;
      persistMockQuizzes();

      return toQuizSummary(updated);
    }

    return liveRequest<QuizSummary>(`/api/v1/quizzes/${quizId}`, {
      method: "PATCH",
      body: JSON.stringify({
        title: payload.title,
        description: payload.description,
        category: payload.category,
        durationSeconds: payload.durationSeconds,
        coverImageUrl: payload.coverImageUrl ?? null,
        isPublished: payload.isPublished,
        status: payload.isPublished ? "published" : "draft",
      }),
    });
  },

  async deleteQuiz(quizId: string): Promise<void> {
    if (isMockModeEnabled()) {
      await delay(260);

      await requireOwnedMockQuiz(quizId);

      const idx = mockQuizzes.findIndex((q) => q.id === quizId);

      if (idx === -1) {
        throw new ApiClientError(404, "NOT_FOUND", "Quiz not found.");
      }

      mockQuizzes.splice(idx, 1);
      persistMockQuizzes();

      return;
    }

    await liveRequest<void>(`/api/v1/quizzes/${quizId}`, {
      method: "DELETE",
    });
  },

  async duplicateQuiz(quizId: string): Promise<QuizSummary> {
    const [source, questions] = await Promise.all([
      this.getQuiz(quizId),
      this.getQuizQuestions(quizId),
    ]);
    return this.createQuiz({
      title: `${source.title} (Copy)`,
      description: source.description,
      category: source.category,
      durationSeconds: source.durationSeconds,
      coverImageUrl: source.coverImageUrl ?? undefined,
      isPublished: false,
      questions,
    });
  },

  async importDirtyDataset(
    content: string,
    format: "csv" | "json",
  ): Promise<DirtyImportReport> {
    if (isMockModeEnabled()) {
      await delay(380);
      return mockParseDirtyDataset(content, format);
    }

    return liveRequest<DirtyImportReport>("/api/v1/quizzes/import", {
      method: "POST",
      body: JSON.stringify({ format, content }),
    });
  },

  async importFromOpenTdb(req: OpenTdbImportRequest): Promise<OpenTdbImportResponse> {
    if (isMockModeEnabled()) {
      await delay(550);
      if (req.simulateDowntime) {
        throw new ApiClientError(
          503,
          "EXTERNAL_API_DOWN",
          "Open Trivia DB (opentdb.com) is unreachable or exceeded the 8s timeout. Retry or import a local CSV/JSON file.",
        );
      }

      const bank: AuthorQuestionInput[] = [
        {
          prompt:
            "[OpenTDB] Which cryptographic protocol secures transport-layer communication for HTTPS?",
          options: ["TLS", "FTP", "SMTP", "ICMP"],
          correctIndex: 0,
          weight: 2,
          difficulty: req.difficulty ?? "medium",
        },
        {
          prompt:
            "[OpenTDB] Which linear data structure follows the Last-In, First-Out principle?",
          options: ["Queue", "Stack", "B+ Tree", "Hash Table"],
          correctIndex: 1,
          weight: 2,
          difficulty: req.difficulty ?? "easy",
        },
        {
          prompt:
            "[OpenTDB] What is the average search complexity in a balanced binary search tree?",
          options: ["O(1)", "O(n²)", "O(log n)", "O(n!)"],
          correctIndex: 2,
          weight: 3,
          difficulty: req.difficulty ?? "medium",
        },
        {
          prompt:
            "[OpenTDB] Which HTTP request header typically carries a Bearer JWT token?",
          options: ["X-Powered-By", "Authorization", "Accept-Language", "Cache-Control"],
          correctIndex: 1,
          weight: 2,
          difficulty: req.difficulty ?? "easy",
        },
        {
          prompt:
            "[OpenTDB] Which Git command creates and immediately switches to a new branch?",
          options: [
            "git checkout -b feat/x",
            "git push --force",
            "git init --bare",
            "git blame",
          ],
          correctIndex: 0,
          weight: 1,
          difficulty: req.difficulty ?? "easy",
        },
      ];

      const selected = bank.slice(0, Math.max(1, Math.min(req.amount, bank.length)));
      return {
        importedCount: selected.length,
        cached: false,
        source: "opentdb",
        questions: selected,
      };
    }

    const { simulateDowntime: _ignore, ...livePayload } = req;
    void _ignore;
    return liveRequest<OpenTdbImportResponse>("/api/v1/integrations/opentdb/import", {
      method: "POST",
      body: JSON.stringify(livePayload),
    });
  },

  async startAttempt(quizId: string): Promise<AttemptStartResponse> {
    if (isMockModeEnabled()) {
      await delay(280);
      const quiz = mockQuizzes.find((q) => q.id === quizId);
      if (!quiz) {
        throw new ApiClientError(404, "NOT_FOUND", "Quiz not found.");
      }

      const now = Date.now();
      const attemptId = `att-${now}`;
      const expiresAtMs = now + quiz.durationSeconds * 1000;

      activeMockAttempts.set(attemptId, {
        attemptId,
        quizId: quiz.id,
        startedAtMs: now,
        expiresAtMs,
        submitted: false,
      });

      // Strip correctOptionId & explanation so zero answer keys leak client-side
      const sanitizedQuestions: ArenaQuestion[] = quiz.questions.map((q) => ({
        id: q.id,
        prompt: q.prompt,
        options: q.options,
        weight: q.weight,
        difficulty: q.difficulty,
        imageUrl: q.imageUrl,
      }));

      return {
        attemptId,
        quizId: quiz.id,
        quizTitle: quiz.title,
        startedAt: new Date(now).toISOString(),
        expiresAt: new Date(expiresAtMs).toISOString(),
        serverTimeUtc: new Date(now).toISOString(),
        durationSeconds: quiz.durationSeconds,
        questions: sanitizedQuestions,
      };
    }

    return liveRequest<AttemptStartResponse>(`/api/v1/quizzes/${quizId}/attempts`, {
      method: "POST",
    });
  },

  async submitAttempt(
    attemptId: string,
    payload: AttemptSubmitPayload,
    studentName = "Demo Student",
  ): Promise<AttemptResult> {
    if (isMockModeEnabled()) {
      await delay(340);
      const attempt = activeMockAttempts.get(attemptId);
      if (!attempt) {
        throw new ApiClientError(404, "NOT_FOUND", "Attempt not found.");
      }
      if (attempt.submitted) {
        throw new ApiClientError(
          409,
          "CONFLICT",
          "This attempt has already been submitted (double-submission protection).",
        );
      }

      const quiz = mockQuizzes.find((q) => q.id === attempt.quizId);
      if (!quiz) {
        throw new ApiClientError(404, "NOT_FOUND", "Associated quiz not found.");
      }

      const now = Date.now();
      const isLate = now > attempt.expiresAtMs + 3000;
      attempt.submitted = true;

      let earnedPoints = 0;
      let maxPoints = 0;
      let correctCount = 0;

      const correction: AttemptCorrectionItem[] = quiz.questions.map((q) => {
        maxPoints += q.weight;
        const selectedOptionId = payload.answers[q.id] ?? null;
        const isCorrect = selectedOptionId === q.correctOptionId;
        const pointsAwarded = isCorrect ? q.weight : 0;
        if (isCorrect) {
          earnedPoints += q.weight;
          correctCount += 1;
        }
        return {
          questionId: q.id,
          prompt: q.prompt,
          selectedOptionId,
          correctOptionId: q.correctOptionId,
          options: q.options,
          isCorrect,
          pointsAwarded,
          maxPoints: q.weight,
          explanation: q.explanation,
        };
      });

      const durationSeconds = Math.max(
        1,
        Math.min(quiz.durationSeconds, Math.round((now - attempt.startedAtMs) / 1000)),
      );
      const percentage = maxPoints > 0 ? Math.round((earnedPoints / maxPoints) * 100) : 0;
      const submittedAt = new Date(now).toISOString();
      const status = isLate ? "expired_auto_submitted" : "submitted";

      // Update leaderboard (replace any previous mock entry for this demo student on same quiz)
      const existingIdx = mockLeaderboard.findIndex(
        (e) => e.studentId === "usr-student-1" && e.quizId === quiz.id,
      );
      const entry: LeaderboardEntry = {
        rank: 0,
        studentId: "usr-student-1",
        studentName,
        quizId: quiz.id,
        quizTitle: quiz.title,
        weightedScore: earnedPoints,
        maxPoints,
        accuracyPercent: Math.round(
          (correctCount / Math.max(1, quiz.questions.length)) * 100,
        ),
        completionSeconds: durationSeconds,
        submittedAt,
      };
      if (existingIdx >= 0) {
        mockLeaderboard[existingIdx] = entry;
      } else {
        mockLeaderboard.push(entry);
      }

      persistAttemptRecord({
        attemptId,
        quizId: quiz.id,
        quizTitle: quiz.title,
        category: quiz.category,
        earnedPoints,
        maxPoints,
        percentage,
        correctCount,
        totalQuestions: quiz.questions.length,
        durationSeconds,
        status,
        submittedAt,
      });

      return {
        attemptId,
        quizId: quiz.id,
        quizTitle: quiz.title,
        earnedPoints,
        maxPoints,
        percentage,
        correctCount,
        totalQuestions: quiz.questions.length,
        durationSeconds,
        status,
        submittedAt,
        correctionAvailable: true,
        correction,
      };
    }

    const res = await liveRequest<AttemptResult>(`/api/v1/attempts/${attemptId}/submit`, {
      method: "POST",
      body: JSON.stringify(payload),
    });

    persistAttemptRecord({
      attemptId: res.attemptId,
      quizId: res.quizId,
      quizTitle: res.quizTitle,
      category: "Assessment",
      earnedPoints: res.earnedPoints,
      maxPoints: res.maxPoints,
      percentage: res.percentage,
      correctCount: res.correctCount,
      totalQuestions: res.totalQuestions,
      durationSeconds: res.durationSeconds,
      status: res.status,
      submittedAt: res.submittedAt,
    });

    return res;
  },

  async getLeaderboard(quizId?: string): Promise<LeaderboardEntry[]> {
    if (isMockModeEnabled()) {
      await delay(240);
      const filtered = quizId
        ? mockLeaderboard.filter((entry) => entry.quizId === quizId)
        : [...mockLeaderboard];

      return filtered
        .sort((a, b) => {
          const scoreA = quizId
            ? a.weightedScore
            : a.weightedScore / Math.max(1, a.maxPoints);
          const scoreB = quizId
            ? b.weightedScore
            : b.weightedScore / Math.max(1, b.maxPoints);
          if (scoreB !== scoreA) return scoreB - scoreA;
          return a.completionSeconds - b.completionSeconds;
        })
        .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
    }

    const query = quizId ? `?quiz_id=${encodeURIComponent(quizId)}` : "";
    return liveRequest<LeaderboardEntry[]>(`/api/v1/leaderboard${query}`, {
      method: "GET",
    });
  },

  listRecentAttempts(): StudentAttemptRecord[] {
    return loadStoredAttempts();
  },
};
