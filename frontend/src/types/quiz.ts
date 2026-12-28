import type { AuthorQuestionInput, QuizStatus, QuizSummary } from "./quizarena";

export interface QuizScoring {
  wrongAnswerPenalty: number;
}

export interface DifficultyQuotas {
  easy: number;
  medium: number;
  hard: number;
}

export type QuizSelection =
  | {
      mode: "all";
    }
  | {
      mode: "byDifficulty";
      easy: number;
      medium: number;
      hard: number;
    };

export interface CreateQuizRequest {
  title: string;
  description: string;
  category: string;
  durationSeconds: number;
  coverImageUrl?: string | null;
  status?: "draft" | "published";
  scoring?: QuizScoring;
  selection?: QuizSelection;
  questions: AuthorQuestionInput[];
}

export interface UpdateQuizRequest {
  title?: string;
  description?: string;
  category?: string;
  durationSeconds?: number;
  coverImageUrl?: string | null;
  status?: QuizStatus;
  scoring?: QuizScoring;
  selection?: QuizSelection;
}

export interface QuizDetail extends QuizSummary {
  scoring: QuizScoring;
  selection: QuizSelection;
}
