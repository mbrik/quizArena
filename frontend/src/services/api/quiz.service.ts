import type { QuizSummary, AuthorQuestionInput } from "../../types/quizarena";

import type { CreateQuizRequest } from "../../types/quiz";
import { api, isMockModeEnabled } from "../../lib/api";
import { httpClient } from "./client";

async function listQuizzes(): Promise<QuizSummary[]> {
  if (isMockModeEnabled()) {
    return api.listQuizzes(true);
  }

  return httpClient.request<QuizSummary[]>("/quizzes");
}

async function getQuiz(quizId: string): Promise<QuizSummary> {
  if (isMockModeEnabled()) {
    return api.getQuiz(quizId);
  }

  return httpClient.request<QuizSummary>(`/quizzes/${encodeURIComponent(quizId)}`);
}

async function getQuestions(quizId: string): Promise<AuthorQuestionInput[]> {
  if (isMockModeEnabled()) {
    return api.getQuizQuestions(quizId);
  }

  return httpClient.request<AuthorQuestionInput[]>(
    `/quizzes/${encodeURIComponent(quizId)}/questions`,
  );
}

async function createQuiz(payload: CreateQuizRequest): Promise<QuizSummary> {
  if (isMockModeEnabled()) {
    return api.createQuiz({
      title: payload.title,
      description: payload.description,
      category: payload.category,
      durationSeconds: payload.durationSeconds,
      coverImageUrl: payload.coverImageUrl ?? undefined,
      isPublished: payload.status === "published",
      questions: payload.questions,
    });
  }

  return httpClient.request<QuizSummary>("/quizzes", {
    method: "POST",
    body: payload,
  });
}

async function deleteQuiz(quizId: string): Promise<void> {
  if (isMockModeEnabled()) {
    return api.deleteQuiz(quizId);
  }

  return httpClient.request<void>(`/quizzes/${encodeURIComponent(quizId)}`, {
    method: "DELETE",
  });
}

async function duplicateQuiz(quizId: string): Promise<QuizSummary> {
  const [source, questions] = await Promise.all([getQuiz(quizId), getQuestions(quizId)]);

  return createQuiz({
    title: `${source.title} (Copy)`,
    description: source.description,
    category: source.category,
    durationSeconds: source.durationSeconds,
    coverImageUrl: source.coverImageUrl,
    status: "draft",
    questions: questions.map((question) => ({
      prompt: question.prompt,
      options: question.options,
      correctIndex: question.correctIndex,
      weight: question.weight,
      difficulty: question.difficulty,
      explanation: question.explanation,
      imageUrl: question.imageUrl,
    })),
  });
}

export const quizService = {
  listQuizzes,
  getQuiz,
  getQuestions,
  createQuiz,
  deleteQuiz,
  duplicateQuiz,
};
