import {
  ApiClientError,
  ArenaQuestion,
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
  QuizSummary,
  RejectedImportRow,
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

function mapHttpError(status: number, detail?: string): ApiClientError {
  switch (status) {
    case 400:
    case 422:
      return new ApiClientError(
        status,
        "BAD_REQUEST",
        detail || "Requête invalide. Vérifiez les champs saisis.",
      );
    case 401:
      return new ApiClientError(
        status,
        "UNAUTHORIZED",
        detail || "Session expirée ou identifiants invalides. Veuillez vous reconnecter.",
      );
    case 403:
      return new ApiClientError(
        status,
        "FORBIDDEN",
        detail || "Accès refusé : votre rôle ne permet pas cette action.",
      );
    case 404:
      return new ApiClientError(status, "NOT_FOUND", detail || "Ressource introuvable.");
    case 409:
      return new ApiClientError(
        status,
        "CONFLICT",
        detail ||
          "Conflit détecté (tentative déjà soumise, délai expiré ou ressource dupliquée).",
      );
    case 502:
    case 503:
    case 504:
      return new ApiClientError(
        status,
        "EXTERNAL_API_DOWN",
        detail ||
          "Service externe temporairement indisponible (Render en réveil ou Open Trivia DB hors ligne).",
      );
    default:
      return new ApiClientError(
        status,
        "SERVER_ERROR",
        detail || "Erreur interne du serveur. Réessayez dans quelques instants.",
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
        const body = (await response.json()) as { detail?: string; message?: string };
        detail = body.detail || body.message;
      } catch {
        detail = undefined;
      }
      throw mapHttpError(response.status, detail);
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
        "Le serveur met trop de temps à répondre (délai dépassé). Réessayez dans quelques secondes.",
      );
    }
    throw new ApiClientError(
      0,
      "NETWORK_ERROR",
      "Impossible de joindre l'API. Vérifiez votre connexion ou activez le mode Mock.",
    );
  } finally {
    window.clearTimeout(slowTimer);
    window.clearTimeout(abortTimer);
    notifyColdStart(false, path);
  }
}

/* ============================================================================
 * Mock Data Store (allows full frontend development & demos without backend)
 * ============================================================================ */

interface MockStoredQuestion {
  id: string;
  prompt: string;
  options: { id: string; label: string }[];
  correctOptionId: string;
  weight: number;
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

const mockQuizzes: MockStoredQuiz[] = [
  {
    id: "quiz-gl-2026",
    title: "Génie Logiciel & Architecture Web",
    description:
      "Évaluation chronométrée couvrant REST, UML, CI/CD et sécurité anti-triche côté serveur.",
    category: "Software Engineering",
    durationSeconds: 180,
    questionCount: 4,
    totalPoints: 10,
    isPublished: true,
    createdBy: "Prof. Amine Benali",
    questions: [
      {
        id: "q-1",
        prompt:
          "Pourquoi le chronomètre d'une évaluation en ligne doit-il être vérifié côté serveur ?",
        options: [
          { id: "a", label: "Pour réduire la consommation mémoire du navigateur" },
          {
            id: "b",
            label:
              "Car un client peut modifier l'horloge locale ou contourner le JS navigateur",
          },
          { id: "c", label: "Car JavaScript ne possède pas de fonction Date" },
          { id: "d", label: "Uniquement pour afficher le fuseau horaire UTC" },
        ],
        correctOptionId: "b",
        weight: 3,
      },
      {
        id: "q-2",
        prompt:
          "Quel code HTTP est le plus approprié lorsqu'un étudiant soumet deux fois la même tentative ?",
        options: [
          { id: "a", label: "200 OK" },
          { id: "b", label: "301 Moved Permanently" },
          { id: "c", label: "409 Conflict" },
          { id: "d", label: "418 I'm a teapot" },
        ],
        correctOptionId: "c",
        weight: 2,
      },
      {
        id: "q-3",
        prompt:
          "Sur un hébergement gratuit Render, pourquoi ne faut-il pas stocker les images téléversées sur le disque local ?",
        options: [
          {
            id: "a",
            label: "Le système de fichiers est éphémère et réinitialisé au redémarrage",
          },
          { id: "b", label: "Render bloque les fichiers PNG" },
          { id: "c", label: "PostgreSQL interdit les URLs externes" },
          { id: "d", label: "React ne sait pas afficher des images HTTPS" },
        ],
        correctOptionId: "a",
        weight: 3,
      },
      {
        id: "q-4",
        prompt:
          "Dans un pipeline CI GitHub Actions pour QuizArena, quel outil vérifie le formatage Python ?",
        options: [
          { id: "a", label: "ESLint" },
          { id: "b", label: "Black (--check)" },
          { id: "c", label: "Tailwind CLI" },
          { id: "d", label: "Vite preview" },
        ],
        correctOptionId: "b",
        weight: 2,
      },
    ],
  },
  {
    id: "quiz-sql-perf",
    title: "Bases de Données PostgreSQL & Indexation",
    description:
      "Optimisation des requêtes de classement, clés étrangères et transactions concurrentes.",
    category: "Databases",
    durationSeconds: 120,
    questionCount: 3,
    totalPoints: 7,
    isPublished: true,
    createdBy: "Prof. Amine Benali",
    questions: [
      {
        id: "q-sql-1",
        prompt:
          "Quel index composite accélère le classement par quiz (score décroissant, durée croissante) ?",
        options: [
          { id: "a", label: "INDEX (quiz_id, score DESC, duration_seconds ASC)" },
          { id: "b", label: "INDEX (student_email)" },
          { id: "c", label: "INDEX (created_at)" },
          { id: "d", label: "Aucun index n'est utile sur PostgreSQL" },
        ],
        correctOptionId: "a",
        weight: 3,
      },
      {
        id: "q-sql-2",
        prompt:
          "Quelle contrainte garantit qu'un email utilisateur reste unique en base ?",
        options: [
          { id: "a", label: "NOT NULL" },
          { id: "b", label: "UNIQUE" },
          { id: "c", label: "CHECK (email <> '')" },
          { id: "d", label: "DEFAULT" },
        ],
        correctOptionId: "b",
        weight: 2,
      },
      {
        id: "q-sql-3",
        prompt:
          "Que protège un verrouillage de ligne (SELECT ... FOR UPDATE) lors d'un submit ?",
        options: [
          { id: "a", label: "Les requêtes CSS" },
          { id: "b", label: "Les conditions de course (double soumission simultanée)" },
          { id: "c", label: "La taille des images Cloudinary" },
          { id: "d", label: "Le cache DNS" },
        ],
        correctOptionId: "b",
        weight: 2,
      },
    ],
  },
];

const mockLeaderboard: LeaderboardEntry[] = [
  {
    rank: 1,
    studentId: "stu-1",
    studentName: "Yasmine Khelifi",
    quizId: "quiz-gl-2026",
    quizTitle: "Génie Logiciel & Architecture Web",
    weightedScore: 10,
    maxPoints: 10,
    accuracyPercent: 100,
    completionSeconds: 74,
    submittedAt: "2026-12-18T19:15:00Z",
  },
  {
    rank: 2,
    studentId: "stu-2",
    studentName: "Karim Boudiaf",
    quizId: "quiz-gl-2026",
    quizTitle: "Génie Logiciel & Architecture Web",
    weightedScore: 10,
    maxPoints: 10,
    accuracyPercent: 100,
    completionSeconds: 98,
    submittedAt: "2026-12-18T19:40:00Z",
  },
  {
    rank: 3,
    studentId: "stu-3",
    studentName: "Lina Mansouri",
    quizId: "quiz-gl-2026",
    quizTitle: "Génie Logiciel & Architecture Web",
    weightedScore: 8,
    maxPoints: 10,
    accuracyPercent: 75,
    completionSeconds: 82,
    submittedAt: "2026-12-18T20:02:00Z",
  },
  {
    rank: 4,
    studentId: "stu-1",
    studentName: "Yasmine Khelifi",
    quizId: "quiz-sql-perf",
    quizTitle: "Bases de Données PostgreSQL & Indexation",
    weightedScore: 7,
    maxPoints: 7,
    accuracyPercent: 100,
    completionSeconds: 51,
    submittedAt: "2026-12-18T20:20:00Z",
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

function validateQuestionCandidate(
  rowNumber: number,
  rawPreview: string,
  candidate: Partial<{
    prompt: string;
    options: string[];
    correctIndex: number;
    weight: number;
    imageUrl?: string;
  }>,
): { valid?: AuthorQuestionInput; rejected?: RejectedImportRow } {
  const reasons: string[] = [];
  const prompt = String(candidate.prompt ?? "").trim();
  if (prompt.length < 5) {
    reasons.push("Question vide ou trop courte (< 5 caractères)");
  }

  const options = (candidate.options ?? []).map((o) => String(o ?? "").trim());
  if (options.length !== 4 || options.some((o) => o.length === 0)) {
    reasons.push("Exactement 4 options non vides sont requises");
  } else if (new Set(options.map((o) => o.toLowerCase())).size < 4) {
    reasons.push("Options dupliquées détectées");
  }

  const correctIndex = Number(candidate.correctIndex);
  if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
    reasons.push("Index de bonne réponse invalide (attendu: 0 à 3)");
  }

  const weight = Number(candidate.weight);
  if (!Number.isFinite(weight) || weight < 1 || weight > 20) {
    reasons.push("Pondération invalide (attendu: nombre entre 1 et 20)");
  }

  const imageUrl = candidate.imageUrl?.trim();
  if (imageUrl && !isValidHttpsUrl(imageUrl)) {
    reasons.push("URL d'image invalide (HTTPS externe/Cloudinary requis)");
  }

  if (reasons.length > 0) {
    return { rejected: { rowNumber, rawPreview, reasons } };
  }

  return {
    valid: {
      prompt,
      options: [options[0], options[1], options[2], options[3]],
      correctIndex,
      weight,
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
        "JSON mal formé : impossible de parser le fichier.",
      );
    }
    if (!Array.isArray(parsed)) {
      throw new ApiClientError(
        400,
        "BAD_REQUEST",
        "Le JSON doit contenir un tableau d'objets question.",
      );
    }

    parsed.forEach((item, idx) => {
      const obj = (item && typeof item === "object" ? item : {}) as Record<
        string,
        unknown
      >;
      const result = validateQuestionCandidate(
        idx + 1,
        JSON.stringify(item).slice(0, 120),
        {
          prompt: String(obj.prompt ?? ""),
          options: Array.isArray(obj.options) ? obj.options.map(String) : [],
          correctIndex: Number(obj.correctIndex ?? obj.correct_index),
          weight: Number(obj.weight),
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

  // CSV format: prompt,optA,optB,optC,optD,correctIndex,weight,imageUrl(optional)
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    throw new ApiClientError(400, "BAD_REQUEST", "Le fichier CSV est vide.");
  }

  const startIndex = lines[0].toLowerCase().startsWith("prompt,") ? 1 : 0;
  const dataLines = lines.slice(startIndex);

  dataLines.forEach((line, idx) => {
    const rowNumber = idx + startIndex + 1;
    const cols = line.split(",").map((c) => c.trim());
    const result = validateQuestionCandidate(rowNumber, line.slice(0, 120), {
      prompt: cols[0],
      options: [cols[1] ?? "", cols[2] ?? "", cols[3] ?? "", cols[4] ?? ""],
      correctIndex: Number(cols[5]),
      weight: Number(cols[6]),
      imageUrl: cols[7] || undefined,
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

/* ============================================================================
 * Public API Client
 * ============================================================================ */

export const api = {
  async checkHealth(): Promise<HealthStatus> {
    if (isMockModeEnabled()) {
      await delay(200);
      return {
        status: "ok",
        service: "QuizArena Mock API",
        version: "0.1.0-mock",
        environment: "mock",
        database_configured: true,
        server_time_utc: new Date().toISOString(),
      };
    }
    return liveRequest<HealthStatus>("/health", { method: "GET" });
  },

  async login(email: string, password: string): Promise<AuthSession> {
    if (isMockModeEnabled()) {
      await delay(300);
      const normalized = email.trim().toLowerCase();
      if (!normalized || password.length < 4) {
        throw new ApiClientError(
          401,
          "UNAUTHORIZED",
          "Email ou mot de passe invalide (utilisez les comptes démo ci-dessous).",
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

  async listQuizzes(): Promise<QuizSummary[]> {
    if (isMockModeEnabled()) {
      await delay(350);
      return mockQuizzes.map(({ questions: _q, ...summary }) => {
        void _q;
        return summary;
      });
    }
    return liveRequest<QuizSummary[]>("/api/v1/quizzes", { method: "GET" });
  },

  async createQuiz(payload: {
    title: string;
    description: string;
    category: string;
    durationSeconds: number;
    coverImageUrl?: string;
    questions: AuthorQuestionInput[];
  }): Promise<QuizSummary> {
    if (isMockModeEnabled()) {
      await delay(400);
      if (!payload.title.trim() || payload.questions.length === 0) {
        throw new ApiClientError(
          400,
          "BAD_REQUEST",
          "Un titre et au moins une question valide sont requis.",
        );
      }
      const id = `quiz-${Date.now()}`;
      const totalPoints = payload.questions.reduce((acc, q) => acc + q.weight, 0);
      const created: MockStoredQuiz = {
        id,
        title: payload.title.trim(),
        description: payload.description.trim() || "Évaluation créée par l'enseignant.",
        category: payload.category || "General",
        durationSeconds: payload.durationSeconds,
        questionCount: payload.questions.length,
        totalPoints,
        isPublished: true,
        createdBy: "Prof. Amine Benali",
        coverImageUrl: payload.coverImageUrl,
        questions: payload.questions.map((q, idx) => ({
          id: `${id}-q-${idx + 1}`,
          prompt: q.prompt,
          weight: q.weight,
          imageUrl: q.imageUrl,
          options: q.options.map((label, optIdx) => ({
            id: ["a", "b", "c", "d"][optIdx],
            label,
          })),
          correctOptionId: ["a", "b", "c", "d"][q.correctIndex],
        })),
      };
      mockQuizzes.unshift(created);
      const { questions: _q, ...summary } = created;
      void _q;
      return summary;
    }

    return liveRequest<QuizSummary>("/api/v1/quizzes", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async importDirtyDataset(
    content: string,
    format: "csv" | "json",
  ): Promise<DirtyImportReport> {
    if (isMockModeEnabled()) {
      await delay(450);
      return mockParseDirtyDataset(content, format);
    }

    return liveRequest<DirtyImportReport>("/api/v1/quizzes/import", {
      method: "POST",
      body: JSON.stringify({ format, content }),
    });
  },

  async importFromOpenTdb(req: OpenTdbImportRequest): Promise<OpenTdbImportResponse> {
    if (isMockModeEnabled()) {
      await delay(650);
      if (req.simulateDowntime) {
        throw new ApiClientError(
          503,
          "EXTERNAL_API_DOWN",
          "Open Trivia DB (opentdb.com) est injoignable ou a dépassé le timeout de 8s. Réessayez ou importez un fichier local CSV/JSON.",
        );
      }

      const bank: AuthorQuestionInput[] = [
        {
          prompt:
            "[OpenTDB] Quel protocole assure le chiffrement de la couche transport pour HTTPS ?",
          options: ["TLS", "FTP", "SMTP", "ICMP"],
          correctIndex: 0,
          weight: 2,
        },
        {
          prompt:
            "[OpenTDB] Quelle structure de données fonctionne selon le principe LIFO ?",
          options: ["File (Queue)", "Pile (Stack)", "Arbre B+", "Table de hachage"],
          correctIndex: 1,
          weight: 2,
        },
        {
          prompt:
            "[OpenTDB] Quelle complexité moyenne offre la recherche dans un arbre binaire équilibré ?",
          options: ["O(1)", "O(n²)", "O(log n)", "O(n!)"],
          correctIndex: 2,
          weight: 3,
        },
        {
          prompt:
            "[OpenTDB] Quel en-tête HTTP transmet généralement un jeton JWT Bearer ?",
          options: ["X-Powered-By", "Authorization", "Accept-Language", "Cache-Control"],
          correctIndex: 1,
          weight: 2,
        },
        {
          prompt:
            "[OpenTDB] Quelle commande Git crée et bascule sur une nouvelle branche ?",
          options: [
            "git checkout -b feat/x",
            "git push --force",
            "git init --bare",
            "git blame",
          ],
          correctIndex: 0,
          weight: 1,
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

    return liveRequest<OpenTdbImportResponse>("/api/v1/integrations/opentdb/import", {
      method: "POST",
      body: JSON.stringify(req),
    });
  },

  async startAttempt(quizId: string): Promise<AttemptStartResponse> {
    if (isMockModeEnabled()) {
      await delay(350);
      const quiz = mockQuizzes.find((q) => q.id === quizId);
      if (!quiz) {
        throw new ApiClientError(404, "NOT_FOUND", "Quiz introuvable.");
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

      // Strip correctOptionId so no answer keys leak to the browser
      const sanitizedQuestions: ArenaQuestion[] = quiz.questions.map((q) => ({
        id: q.id,
        prompt: q.prompt,
        options: q.options,
        weight: q.weight,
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
    studentName = "Étudiant Démo",
  ): Promise<AttemptResult> {
    if (isMockModeEnabled()) {
      await delay(400);
      const attempt = activeMockAttempts.get(attemptId);
      if (!attempt) {
        throw new ApiClientError(404, "NOT_FOUND", "Tentative introuvable.");
      }
      if (attempt.submitted) {
        throw new ApiClientError(
          409,
          "CONFLICT",
          "Cette tentative a déjà été soumise (protection anti double-soumission).",
        );
      }

      const quiz = mockQuizzes.find((q) => q.id === attempt.quizId);
      if (!quiz) {
        throw new ApiClientError(404, "NOT_FOUND", "Quiz associé introuvable.");
      }

      const now = Date.now();
      const isLate = now > attempt.expiresAtMs + 2000;
      attempt.submitted = true;

      let earnedPoints = 0;
      let maxPoints = 0;
      let correctCount = 0;

      quiz.questions.forEach((q) => {
        maxPoints += q.weight;
        if (payload.answers[q.id] === q.correctOptionId) {
          earnedPoints += q.weight;
          correctCount += 1;
        }
      });

      const durationSeconds = Math.max(
        1,
        Math.min(quiz.durationSeconds, Math.round((now - attempt.startedAtMs) / 1000)),
      );
      const percentage = maxPoints > 0 ? Math.round((earnedPoints / maxPoints) * 100) : 0;

      // Record into leaderboard and re-rank (weightedScore DESC, completionSeconds ASC)
      mockLeaderboard.push({
        rank: 0,
        studentId: "usr-student-1",
        studentName,
        quizId: quiz.id,
        quizTitle: quiz.title,
        weightedScore: earnedPoints,
        maxPoints,
        accuracyPercent: percentage,
        completionSeconds: durationSeconds,
        submittedAt: new Date(now).toISOString(),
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
        status: isLate ? "expired_auto_submitted" : "submitted",
        submittedAt: new Date(now).toISOString(),
      };
    }

    return liveRequest<AttemptResult>(`/api/v1/attempts/${attemptId}/submit`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async getLeaderboard(quizId?: string): Promise<LeaderboardEntry[]> {
    if (isMockModeEnabled()) {
      await delay(300);
      const filtered = quizId
        ? mockLeaderboard.filter((entry) => entry.quizId === quizId)
        : [...mockLeaderboard];

      return filtered
        .sort((a, b) => {
          if (b.weightedScore !== a.weightedScore) {
            return b.weightedScore - a.weightedScore;
          }
          return a.completionSeconds - b.completionSeconds;
        })
        .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
    }

    const query = quizId ? `?quiz_id=${encodeURIComponent(quizId)}` : "";
    return liveRequest<LeaderboardEntry[]>(`/api/v1/leaderboard${query}`, {
      method: "GET",
    });
  },
};
