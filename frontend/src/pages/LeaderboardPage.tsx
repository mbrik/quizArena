import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Award, Clock, Medal, Trophy } from "lucide-react";
import { ErrorBanner } from "../components/ErrorBanner";
import { TableSkeleton } from "../components/LoadingSkeleton";
import { api } from "../lib/api";
import { LeaderboardEntry, QuizSummary } from "../types/quizarena";

export function LeaderboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedQuizId = searchParams.get("quizId") || "";

  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [quizList, board] = await Promise.all([
        api.listQuizzes(),
        api.getLeaderboard(selectedQuizId || undefined),
      ]);
      setQuizzes(quizList);
      setEntries(board);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [selectedQuizId]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  const handleQuizFilter = (quizId: string) => {
    if (quizId) {
      setSearchParams({ quizId });
    } else {
      setSearchParams({});
    }
  };

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Trophy className="h-6 w-6 text-amber-500" />
            Classement Pondéré
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Trié par score pondéré décroissant, puis départagé par la durée de complétion
            la plus rapide.
          </p>
        </div>

        <select
          value={selectedQuizId}
          onChange={(e) => handleQuizFilter(e.target.value)}
          aria-label="Filtrer par quiz"
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-2xs"
        >
          <option value="">Tous les quiz</option>
          {quizzes.map((q) => (
            <option key={q.id} value={q.id}>
              {q.title}
            </option>
          ))}
        </select>
      </div>

      {Boolean(error) && <ErrorBanner error={error} onRetry={loadLeaderboard} />}

      {loading ? (
        <TableSkeleton rows={5} />
      ) : entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          Aucune tentative classée pour cette sélection.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full min-w-[640px] border-collapse text-start text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3.5 text-start">Rang</th>
                <th className="px-5 py-3.5 text-start">Étudiant</th>
                <th className="px-5 py-3.5 text-start">Évaluation</th>
                <th className="px-5 py-3.5 text-start">Score pondéré</th>
                <th className="px-5 py-3.5 text-start">Précision</th>
                <th className="px-5 py-3.5 text-start">Temps</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((entry) => (
                <tr
                  key={`${entry.studentId}-${entry.quizId}-${entry.submittedAt}`}
                  className="transition hover:bg-slate-50/70"
                >
                  <td className="px-5 py-4 font-bold">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs ${
                        entry.rank === 1
                          ? "bg-amber-100 text-amber-800"
                          : entry.rank === 2
                            ? "bg-slate-200 text-slate-700"
                            : entry.rank === 3
                              ? "bg-orange-100 text-orange-800"
                              : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {entry.rank <= 3 && <Medal className="h-3.5 w-3.5" />}#{entry.rank}
                    </span>
                  </td>
                  <td className="px-5 py-4 font-semibold text-slate-900">
                    {entry.studentName}
                  </td>
                  <td className="px-5 py-4 text-slate-600">{entry.quizTitle}</td>
                  <td className="px-5 py-4">
                    <span className="inline-flex items-center gap-1 font-bold text-indigo-700">
                      <Award className="h-4 w-4 text-amber-500" />
                      {entry.weightedScore} / {entry.maxPoints} pts
                    </span>
                  </td>
                  <td className="px-5 py-4 font-medium text-emerald-700">
                    {entry.accuracyPercent}%
                  </td>
                  <td className="px-5 py-4 font-mono text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {entry.completionSeconds}s
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
