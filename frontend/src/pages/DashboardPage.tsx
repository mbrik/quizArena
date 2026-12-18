import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  Award,
  Clock,
  HelpCircle,
  Play,
  PlusCircle,
  Trophy,
} from "lucide-react";
import { ErrorBanner } from "../components/ErrorBanner";
import { CardGridSkeleton } from "../components/LoadingSkeleton";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import { HealthStatus, QuizSummary } from "../types/quizarena";

export function DashboardPage() {
  const { user } = useAuth();
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [quizList, healthRes] = await Promise.all([
        api.listQuizzes(),
        api.checkHealth().catch(() => null),
      ]);
      setQuizzes(quizList);
      setHealth(healthRes);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
            Espace {user?.role === "teacher" ? "Enseignant" : "Étudiant"}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Bonjour, {user?.fullName}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {user?.role === "teacher"
              ? "Créez des évaluations pondérées, importez des fichiers CSV/JSON ou synchronisez depuis Open Trivia DB."
              : "Choisissez une évaluation chronométrée et grimpez dans le classement pondéré."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {health && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
              <Activity className="h-3.5 w-3.5" />
              API {health.status.toUpperCase()} ({health.environment})
            </span>
          )}
          {user?.role === "teacher" && (
            <Link
              to="/builder"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              <PlusCircle className="h-4 w-4" />
              Nouveau Quiz / Import
            </Link>
          )}
          <Link
            to="/leaderboard"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <Trophy className="h-4 w-4 text-amber-500" />
            Voir le Classement
          </Link>
        </div>
      </section>

      {Boolean(error) && <ErrorBanner error={error} onRetry={loadData} />}

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            Évaluations disponibles ({quizzes.length})
          </h2>
        </div>

        {loading ? (
          <CardGridSkeleton count={3} />
        ) : quizzes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm font-medium text-slate-600">
              Aucun quiz publié pour le moment.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {quizzes.map((quiz) => (
              <article
                key={quiz.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-200 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      {quiz.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                      <Clock className="h-3.5 w-3.5" />
                      {Math.ceil(quiz.durationSeconds / 60)} min
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-bold text-slate-900">
                    {quiz.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600">{quiz.description}</p>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <HelpCircle className="h-3.5 w-3.5" />
                      {quiz.questionCount} questions
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                      <Award className="h-3.5 w-3.5 text-amber-500" />
                      {quiz.totalPoints} pts pondérés
                    </span>
                  </div>
                  <Link
                    to={`/arena/${quiz.id}`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-600"
                  >
                    <Play className="h-4 w-4" />
                    Lancer l&apos;Arène Chronométrée
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
