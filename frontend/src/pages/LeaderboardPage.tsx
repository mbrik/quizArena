import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowUpDown, Award, Clock, Medal, Trophy } from "lucide-react";
import { ErrorBanner } from "../components/ErrorBanner";
import { TableSkeleton } from "../components/LoadingSkeleton";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import { LeaderboardEntry, QuizSummary } from "../types/quizarena";

type SortMode = "rank" | "speed";

function podiumMeta(rank: number) {
  if (rank === 1) {
    return {
      label: "1st Place",
      border: "border-gold/60",
      wash: "bg-ochre-soft/60",
      badge: "bg-gold/15 text-ochre border-gold/40",
      iconClass: "text-gold",
    };
  }
  if (rank === 2) {
    return {
      label: "2nd Place",
      border: "border-pewter/35",
      wash: "bg-pewter-soft/70",
      badge: "bg-pewter-soft text-pewter border-pewter/30",
      iconClass: "text-pewter",
    };
  }
  return {
    label: "3rd Place",
    border: "border-bronze/35",
    wash: "bg-bronze-soft/70",
    badge: "bg-bronze-soft text-bronze border-bronze/30",
    iconClass: "text-bronze",
  };
}

export function LeaderboardPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedQuizId = searchParams.get("quizId") || "";

  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [sortMode, setSortMode] = useState<SortMode>("rank");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [quizList, board] = await Promise.all([
        api.listQuizzes(false),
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
    if (quizId) setSearchParams({ quizId });
    else setSearchParams({});
  };

  const displayedEntries = useMemo(() => {
    if (sortMode === "speed") {
      return [...entries].sort((a, b) => a.completionSeconds - b.completionSeconds);
    }
    return entries;
  }, [entries, sortMode]);

  const topThree = entries.slice(0, 3);

  const isCurrentUser = (entry: LeaderboardEntry) =>
    Boolean(
      user &&
      (entry.studentId === user.id ||
        entry.studentName.toLowerCase() === user.fullName.toLowerCase()),
    );

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-5 py-10 sm:px-6 lg:px-10">
      {/* Editorial Header */}
      <header className="flex flex-col gap-5 border-b border-border pb-8 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-widest text-muted uppercase">
            Academic Standings
          </p>
          <h1 className="font-display mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl lg:text-[42px]">
            Quiz <span className="italic text-forest">leaderboard.</span>
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
            Ranked by weighted score descending, with fastest completion time breaking
            ties.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-border bg-white p-1">
            <button
              type="button"
              onClick={() => setSortMode("rank")}
              className={`min-h-9 cursor-pointer rounded-md px-3 text-xs font-semibold transition-colors ${
                sortMode === "rank" ? "bg-brand text-white" : "text-muted hover:text-ink"
              }`}
            >
              By rank
            </button>
            <button
              type="button"
              onClick={() => setSortMode("speed")}
              className={`inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-md px-3 text-xs font-semibold transition-colors ${
                sortMode === "speed" ? "bg-brand text-white" : "text-muted hover:text-ink"
              }`}
            >
              <ArrowUpDown size={12} aria-hidden="true" />
              Fastest
            </button>
          </div>

          <label htmlFor="leaderboard-quiz-filter" className="sr-only">
            Filter leaderboard by quiz
          </label>
          <select
            id="leaderboard-quiz-filter"
            value={selectedQuizId}
            onChange={(e) => handleQuizFilter(e.target.value)}
            className="h-11 rounded-lg border border-border bg-white px-4 text-sm font-medium text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/10"
          >
            <option value="">All assessments</option>
            {quizzes.map((q) => (
              <option key={q.id} value={q.id}>
                {q.title}
              </option>
            ))}
          </select>
        </div>
      </header>

      {Boolean(error) && <ErrorBanner error={error} onRetry={loadLeaderboard} />}

      {/* Top-3 Editorial Podium Strip */}
      {!loading && topThree.length > 0 && (
        <section aria-label="Top three performers" className="grid gap-4 md:grid-cols-3">
          {topThree.map((entry) => {
            const meta = podiumMeta(entry.rank);
            const mine = isCurrentUser(entry);
            return (
              <article
                key={`podium-${entry.studentId}-${entry.quizId}-${entry.rank}`}
                className={`rounded-xl border bg-white p-6 ${meta.border} ${
                  mine ? "ring-2 ring-forest/25" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badge}`}
                  >
                    {entry.rank === 1 ? (
                      <Trophy size={12} aria-hidden="true" />
                    ) : (
                      <Medal size={12} aria-hidden="true" />
                    )}
                    {meta.label}
                  </span>
                  <span className="tabular-num font-mono text-xs text-muted">
                    {entry.completionSeconds}s
                  </span>
                </div>

                <h2 className="font-display mt-4 truncate text-xl font-semibold text-ink">
                  {entry.studentName}
                  {mine && (
                    <span className="ms-2 rounded-full bg-sage px-2 py-0.5 font-sans text-[11px] font-medium text-forest">
                      You
                    </span>
                  )}
                </h2>
                <p className="mt-1 truncate text-xs text-muted">{entry.quizTitle}</p>

                <div className="mt-5 flex items-baseline justify-between border-t border-border pt-4">
                  <span className="tabular-num font-mono text-lg font-semibold text-ink">
                    {entry.weightedScore}
                    <span className="text-xs font-normal text-muted">
                      /{entry.maxPoints} pts
                    </span>
                  </span>
                  <span className="tabular-num font-mono text-xs font-semibold text-forest">
                    {entry.accuracyPercent}% accuracy
                  </span>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Single-Axis Ranking Table (Desktop) + Stacked Cards (Mobile) */}
      {loading ? (
        <TableSkeleton rows={5} />
      ) : displayedEntries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-white p-12 text-center">
          <Trophy
            size={26}
            strokeWidth={1.5}
            className="mx-auto text-muted"
            aria-hidden="true"
          />
          <p className="mt-3 text-sm font-semibold text-ink">No ranked submissions yet</p>
          <p className="mt-1 text-xs text-muted">
            Completed student attempts for this selection will appear here.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-clip rounded-xl border border-border bg-white md:block">
            <table className="w-full border-collapse text-start text-sm">
              <thead>
                <tr className="border-b border-border bg-surface/70 text-xs font-semibold tracking-wider text-muted uppercase">
                  <th scope="col" className="px-6 py-3.5 text-start">
                    Rank
                  </th>
                  <th scope="col" className="px-6 py-3.5 text-start">
                    Student
                  </th>
                  <th scope="col" className="px-6 py-3.5 text-start">
                    Assessment
                  </th>
                  <th scope="col" className="px-6 py-3.5 text-end">
                    Weighted Score
                  </th>
                  <th scope="col" className="px-6 py-3.5 text-end">
                    Accuracy
                  </th>
                  <th scope="col" className="px-6 py-3.5 text-end">
                    Time
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {displayedEntries.map((entry) => {
                  const mine = isCurrentUser(entry);
                  const meta = entry.rank <= 3 ? podiumMeta(entry.rank) : null;
                  const cellSticky = mine
                    ? "sticky bottom-0 z-10 bg-sage shadow-[inset_0_1px_0_0_rgba(52,85,74,0.2)]"
                    : "";
                  return (
                    <tr
                      key={`${entry.studentId}-${entry.quizId}-${entry.submittedAt}`}
                      className={`transition-colors ${
                        mine ? "bg-sage" : "hover:bg-surface/60"
                      }`}
                    >
                      <td className={`px-6 py-4 ${cellSticky}`}>
                        {meta ? (
                          <span
                            className={`tabular-num inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold ${meta.badge}`}
                          >
                            <Medal size={12} aria-hidden="true" />#{entry.rank}
                          </span>
                        ) : (
                          <span className="tabular-num font-mono text-xs font-semibold text-muted">
                            #{entry.rank}
                          </span>
                        )}
                      </td>
                      <td className={`px-6 py-4 font-semibold text-ink ${cellSticky}`}>
                        {entry.studentName}
                        {mine && (
                          <span className="ms-2 rounded-full bg-forest px-2 py-0.5 text-[10px] font-semibold text-white">
                            You
                          </span>
                        )}
                      </td>
                      <td className={`px-6 py-4 text-muted ${cellSticky}`}>
                        {entry.quizTitle}
                      </td>
                      <td
                        className={`tabular-num px-6 py-4 text-end font-mono font-semibold text-ink ${cellSticky}`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Award
                            size={14}
                            className={entry.rank === 1 ? "text-gold" : "text-forest"}
                            aria-hidden="true"
                          />
                          {entry.weightedScore}/{entry.maxPoints}
                        </span>
                      </td>
                      <td
                        className={`tabular-num px-6 py-4 text-end font-mono font-medium text-forest ${cellSticky}`}
                      >
                        {entry.accuracyPercent}%
                      </td>
                      <td
                        className={`tabular-num px-6 py-4 text-end font-mono text-xs text-muted ${cellSticky}`}
                      >
                        <span className="inline-flex items-center gap-1">
                          <Clock size={13} aria-hidden="true" />
                          {entry.completionSeconds}s
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked List (zero horizontal scroll) */}
          <div className="space-y-3 md:hidden">
            {displayedEntries.map((entry) => {
              const mine = isCurrentUser(entry);
              return (
                <article
                  key={`mob-${entry.studentId}-${entry.quizId}-${entry.submittedAt}`}
                  className={`rounded-xl border border-border p-4 ${
                    mine ? "border-forest/30 bg-sage/55" : "bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="tabular-num font-mono text-xs font-semibold text-muted">
                        Rank #{entry.rank}
                      </span>
                      <p className="mt-0.5 truncate text-sm font-semibold text-ink">
                        {entry.studentName}
                        {mine && (
                          <span className="ms-1.5 rounded-full bg-forest px-2 py-0.5 text-[10px] font-semibold text-white">
                            You
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-muted">{entry.quizTitle}</p>
                    </div>
                    <div className="tabular-num shrink-0 text-end font-mono">
                      <p className="text-sm font-semibold text-ink">
                        {entry.weightedScore}/{entry.maxPoints} pts
                      </p>
                      <p className="text-xs text-forest">
                        {entry.accuracyPercent}% · {entry.completionSeconds}s
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </main>
  );
}
