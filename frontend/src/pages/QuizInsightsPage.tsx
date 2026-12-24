import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Award,
  BarChart3,
  Clock,
  FileEdit,
  Play,
  Search,
  Trophy,
  Users,
} from "lucide-react";
import { ErrorBanner } from "../components/ErrorBanner";
import { TableSkeleton } from "../components/LoadingSkeleton";
import { useCountUp } from "../hooks/useCountUp";
import { api } from "../lib/api";
import { LeaderboardEntry, QuizSummary } from "../types/quizarena";

type SubmissionSort = "score" | "fastest" | "recent";

function formatSeconds(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

export function QuizInsightsPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const [quiz, setQuiz] = useState<QuizSummary | null>(null);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [sortBy, setSortBy] = useState<SubmissionSort>("score");
  const [searchQuery, setSearchQuery] = useState("");

  const loadData = useCallback(async () => {
    if (!quizId) return;
    setLoading(true);
    setError(null);
    try {
      const [quizRes, boardRes] = await Promise.all([
        api.getQuiz(quizId),
        api.getLeaderboard(quizId),
      ]);
      setQuiz(quizRes);
      setEntries(boardRes);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [quizId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Class summary KPIs
  const totalSubmissions = entries.length;
  const meanAccuracy = useMemo(() => {
    if (entries.length === 0) return 0;
    return Math.round(
      entries.reduce((acc, e) => acc + e.accuracyPercent, 0) / entries.length,
    );
  }, [entries]);

  const meanWeightedScore = useMemo(() => {
    if (entries.length === 0) return 0;
    const sum = entries.reduce((acc, e) => acc + e.weightedScore, 0);
    return Math.round((sum / entries.length) * 10) / 10;
  }, [entries]);

  const fastestSeconds = useMemo(() => {
    if (entries.length === 0) return null;
    return Math.min(...entries.map((e) => e.completionSeconds));
  }, [entries]);

  const passRate = useMemo(() => {
    if (entries.length === 0) return 0;
    const passed = entries.filter((e) => e.accuracyPercent >= 50).length;
    return Math.round((passed / entries.length) * 100);
  }, [entries]);

  // Pure-CSS / SVG score distribution bands
  const distribution = useMemo(() => {
    const bands = [
      {
        id: "distinction",
        label: "90–100%",
        subtitle: "Distinction",
        color: "bg-forest",
        count: 0,
      },
      {
        id: "proficient",
        label: "70–89%",
        subtitle: "Proficient",
        color: "bg-forest/65",
        count: 0,
      },
      {
        id: "developing",
        label: "50–69%",
        subtitle: "Developing",
        color: "bg-gold",
        count: 0,
      },
      {
        id: "review",
        label: "Below 50%",
        subtitle: "Needs review",
        color: "bg-terracotta/80",
        count: 0,
      },
    ];

    entries.forEach((e) => {
      if (e.accuracyPercent >= 90) bands[0].count += 1;
      else if (e.accuracyPercent >= 70) bands[1].count += 1;
      else if (e.accuracyPercent >= 50) bands[2].count += 1;
      else bands[3].count += 1;
    });

    const maxCount = Math.max(1, ...bands.map((b) => b.count));
    return bands.map((b) => ({
      ...b,
      sharePercent: entries.length > 0 ? Math.round((b.count / entries.length) * 100) : 0,
      barWidthPercent: entries.length > 0 ? Math.round((b.count / maxCount) * 100) : 0,
    }));
  }, [entries]);

  const visibleEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? entries.filter((e) => e.studentName.toLowerCase().includes(q))
      : [...entries];

    if (sortBy === "fastest") {
      return filtered.sort(
        (a, b) =>
          a.completionSeconds - b.completionSeconds || b.weightedScore - a.weightedScore,
      );
    }
    if (sortBy === "recent") {
      return filtered.sort(
        (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
      );
    }
    return filtered.sort(
      (a, b) =>
        b.weightedScore - a.weightedScore || a.completionSeconds - b.completionSeconds,
    );
  }, [entries, searchQuery, sortBy]);

  const animatedCount = useCountUp(totalSubmissions, 420);
  const animatedAccuracy = useCountUp(meanAccuracy, 480);

  return (
    <main className="mx-auto max-w-7xl space-y-10 px-5 py-10 sm:px-6 lg:px-10">
      {/* Header */}
      <header className="space-y-4 border-b border-border pb-8">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Back to instructor dashboard
        </Link>

        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="text-xs font-semibold tracking-widest text-muted uppercase">
                Class Insights
              </p>
              {quiz && (
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                    quiz.isPublished
                      ? "border-forest/15 bg-sage text-forest"
                      : "border-ochre-border bg-ochre-soft text-ochre"
                  }`}
                >
                  {quiz.isPublished ? "Published" : "Draft"}
                </span>
              )}
            </div>
            <h1 className="font-display mt-2.5 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              {quiz ? quiz.title : "Assessment insights"}
            </h1>
            {quiz && (
              <p className="tabular-num mt-2 font-mono text-xs text-muted">
                {quiz.category} · {quiz.questionCount} questions · {quiz.totalPoints} max
                pts · {formatSeconds(quiz.durationSeconds)} limit
              </p>
            )}
          </div>

          {quiz && (
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to={`/builder/${quiz.id}`}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-white px-4 text-xs font-semibold text-ink transition-colors hover:bg-surface"
              >
                <FileEdit size={14} aria-hidden="true" />
                Edit quiz
              </Link>
              <Link
                to={`/arena/${quiz.id}`}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-white px-4 text-xs font-semibold text-ink transition-colors hover:bg-surface"
              >
                <Play size={14} aria-hidden="true" />
                Preview arena
              </Link>
              <Link
                to={`/leaderboard?quizId=${encodeURIComponent(quiz.id)}`}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-semibold text-white transition-colors hover:bg-brand-hover"
              >
                <Trophy size={14} aria-hidden="true" />
                Full leaderboard
              </Link>
            </div>
          )}
        </div>
      </header>

      {Boolean(error) && <ErrorBanner error={error} onRetry={loadData} />}

      {loading ? (
        <TableSkeleton rows={4} />
      ) : (
        <>
          {/* Summary Metric Cards */}
          <section aria-label="Assessment class summary">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-xl border border-border bg-white p-5">
                <div className="flex items-center justify-between text-xs font-medium text-muted">
                  <span>Submissions</span>
                  <Users size={16} className="text-forest" aria-hidden="true" />
                </div>
                <p className="tabular-num mt-3 font-mono text-2xl font-semibold text-ink sm:text-3xl">
                  {animatedCount}
                </p>
              </div>

              <div className="rounded-xl border border-border bg-white p-5">
                <div className="flex items-center justify-between text-xs font-medium text-muted">
                  <span>Average Weighted Score</span>
                  <Award size={16} className="text-gold" aria-hidden="true" />
                </div>
                <p className="tabular-num mt-3 font-mono text-2xl font-semibold text-ink sm:text-3xl">
                  {totalSubmissions > 0 ? meanWeightedScore : "—"}
                  {totalSubmissions > 0 && quiz && (
                    <span className="ms-1 text-sm font-normal text-muted">
                      / {quiz.totalPoints}
                    </span>
                  )}
                </p>
              </div>

              <div className="rounded-xl border border-border bg-white p-5">
                <div className="flex items-center justify-between text-xs font-medium text-muted">
                  <span>Mean Accuracy</span>
                  <BarChart3 size={16} className="text-forest" aria-hidden="true" />
                </div>
                <p className="tabular-num mt-3 font-mono text-2xl font-semibold text-ink sm:text-3xl">
                  {totalSubmissions > 0 ? `${animatedAccuracy}%` : "—"}
                </p>
              </div>

              <div className="rounded-xl border border-border bg-white p-5">
                <div className="flex items-center justify-between text-xs font-medium text-muted">
                  <span>Fastest Completion</span>
                  <Clock size={16} className="text-muted" aria-hidden="true" />
                </div>
                <p className="tabular-num mt-3 font-mono text-2xl font-semibold text-ink sm:text-3xl">
                  {fastestSeconds !== null ? formatSeconds(fastestSeconds) : "—"}
                </p>
              </div>
            </div>
          </section>

          {/* Lightweight Editorial Score Distribution Bars */}
          <section
            aria-labelledby="score-distribution-heading"
            className="rounded-xl border border-border bg-white p-6 sm:p-8"
          >
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
              <div>
                <h2
                  id="score-distribution-heading"
                  className="font-display text-2xl font-semibold text-ink"
                >
                  Score distribution
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Accuracy brackets across all recorded student submissions.
                </p>
              </div>
              {totalSubmissions > 0 && (
                <div className="tabular-num rounded-full border border-forest/15 bg-sage px-3.5 py-1 font-mono text-xs font-semibold text-forest">
                  Pass rate (≥ 50%): {passRate}%
                </div>
              )}
            </div>

            {totalSubmissions === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm font-medium text-ink">
                  No submissions recorded for this assessment yet.
                </p>
                <p className="mt-1 text-xs text-muted">
                  Once students finish timed attempts, bracket distributions and timing
                  insights will appear here.
                </p>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {distribution.map((band) => (
                  <div
                    key={band.id}
                    className="grid grid-cols-12 items-center gap-3 text-sm"
                  >
                    <div className="col-span-5 sm:col-span-3">
                      <p className="tabular-num font-mono text-xs font-semibold text-ink">
                        {band.label}
                      </p>
                      <p className="text-[11px] text-muted">{band.subtitle}</p>
                    </div>

                    <div className="col-span-5 sm:col-span-7">
                      <div
                        className="h-3.5 w-full overflow-hidden rounded-full bg-surface"
                        role="img"
                        aria-label={`${band.label} (${band.subtitle}): ${band.count} student${band.count === 1 ? "" : "s"} (${band.sharePercent}%)`}
                      >
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${band.color}`}
                          style={{
                            width: `${band.count > 0 ? Math.max(6, band.barWidthPercent) : 0}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="tabular-num col-span-2 text-end font-mono text-xs">
                      <span className="font-semibold text-ink">{band.count}</span>
                      <span className="ms-1 hidden text-muted sm:inline">
                        ({band.sharePercent}%)
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Student Submissions Table */}
          <section aria-labelledby="submissions-table-heading" className="space-y-4">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <h2
                  id="submissions-table-heading"
                  className="font-display text-2xl font-semibold text-ink"
                >
                  Student submissions
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Ranked by weighted score with completion time as tie-breaker.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-full sm:w-56">
                  <label htmlFor="insights-student-search" className="sr-only">
                    Search student
                  </label>
                  <Search
                    size={15}
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="insights-student-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter by student…"
                    className="h-10 w-full rounded-lg border border-border bg-white pr-3 pl-9 text-xs text-ink outline-none placeholder:text-gray-400 focus:border-brand focus:ring-2 focus:ring-brand/10"
                  />
                </div>

                <div
                  role="group"
                  aria-label="Sort submissions"
                  className="inline-flex rounded-lg border border-border bg-white p-1"
                >
                  {(
                    [
                      { id: "score", label: "Score" },
                      { id: "fastest", label: "Fastest" },
                      { id: "recent", label: "Recent" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={sortBy === opt.id}
                      onClick={() => setSortBy(opt.id)}
                      className={`min-h-8 cursor-pointer rounded-md px-3 text-xs font-medium transition-colors ${
                        sortBy === opt.id
                          ? "bg-brand text-white"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {visibleEntries.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-white p-10 text-center">
                <p className="text-sm font-medium text-ink">
                  {entries.length === 0
                    ? "No student attempts yet."
                    : "No student matches that search."}
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden overflow-hidden rounded-xl border border-border bg-white md:block">
                  <table className="w-full border-collapse text-start text-sm">
                    <thead>
                      <tr className="border-b border-border bg-canvas text-xs font-medium text-muted">
                        <th scope="col" className="px-6 py-3.5 text-start font-medium">
                          Rank
                        </th>
                        <th scope="col" className="px-4 py-3.5 text-start font-medium">
                          Student
                        </th>
                        <th scope="col" className="px-4 py-3.5 text-start font-medium">
                          Weighted Score
                        </th>
                        <th scope="col" className="px-4 py-3.5 text-start font-medium">
                          Accuracy
                        </th>
                        <th scope="col" className="px-4 py-3.5 text-start font-medium">
                          Completion Time
                        </th>
                        <th scope="col" className="px-6 py-3.5 text-end font-medium">
                          Submitted
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {visibleEntries.map((entry) => {
                        const passed = entry.accuracyPercent >= 50;
                        return (
                          <tr
                            key={`${entry.studentId}-${entry.submittedAt}`}
                            className="transition-colors hover:bg-canvas/70"
                          >
                            <td className="tabular-num px-6 py-4 font-mono text-xs font-semibold text-muted">
                              #{entry.rank}
                            </td>
                            <td className="px-4 py-4 font-medium text-ink">
                              {entry.studentName}
                            </td>
                            <td className="tabular-num px-4 py-4 font-mono text-xs font-semibold text-ink">
                              {entry.weightedScore}
                              <span className="font-normal text-muted">
                                {" "}
                                / {entry.maxPoints} pts
                              </span>
                            </td>
                            <td className="tabular-num px-4 py-4 font-mono text-xs">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold ${
                                  passed
                                    ? "bg-sage text-forest"
                                    : "bg-terracotta-soft text-terracotta"
                                }`}
                              >
                                {entry.accuracyPercent}%
                              </span>
                            </td>
                            <td className="tabular-num px-4 py-4 font-mono text-xs text-muted">
                              {formatSeconds(entry.completionSeconds)}
                            </td>
                            <td className="tabular-num px-6 py-4 text-end font-mono text-xs text-muted">
                              {new Date(entry.submittedAt).toLocaleDateString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Stacked Cards */}
                <div className="space-y-2.5 md:hidden">
                  {visibleEntries.map((entry) => {
                    const passed = entry.accuracyPercent >= 50;
                    return (
                      <article
                        key={`${entry.studentId}-${entry.submittedAt}`}
                        className="rounded-xl border border-border bg-white p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="tabular-num font-mono text-xs font-semibold text-muted">
                              #{entry.rank}
                            </span>
                            <span className="text-sm font-semibold text-ink">
                              {entry.studentName}
                            </span>
                          </div>
                          <span
                            className={`tabular-num rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold ${
                              passed
                                ? "bg-sage text-forest"
                                : "bg-terracotta-soft text-terracotta"
                            }`}
                          >
                            {entry.accuracyPercent}%
                          </span>
                        </div>
                        <div className="tabular-num mt-2 flex items-center justify-between font-mono text-xs text-muted">
                          <span>
                            {entry.weightedScore}/{entry.maxPoints} pts
                          </span>
                          <span>{formatSeconds(entry.completionSeconds)}</span>
                          <span>{new Date(entry.submittedAt).toLocaleDateString()}</span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        </>
      )}
    </main>
  );
}
