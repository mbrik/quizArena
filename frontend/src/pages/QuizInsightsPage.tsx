import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  FileEdit,
  Play,
  Search,
  Trophy,
  Users,
} from "lucide-react";
import { ErrorBanner } from "../components/ErrorBanner";
import { LedgerStatsSkeleton, TableSkeleton } from "../components/LoadingSkeleton";
import { CountUp } from "../components/ui/CountUp";
import { EditorialBotanicalAccent } from "../components/ui/EditorialBotanicalAccent";
import { EmptyState } from "../components/ui/EmptyState";
import { Reveal } from "../components/ui/Reveal";
import { SlidingTabs } from "../components/ui/SlidingTabs";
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

  const distribution = useMemo(() => {
    const bands = [
      {
        id: "distinction",
        label: "90–100%",
        subtitle: "Distinction",
        barColor: "bg-forest",
        count: 0,
      },
      {
        id: "proficient",
        label: "70–89%",
        subtitle: "Proficient",
        barColor: "bg-forest/65",
        count: 0,
      },
      {
        id: "developing",
        label: "50–69%",
        subtitle: "Developing",
        barColor: "bg-gold",
        count: 0,
      },
      {
        id: "review",
        label: "Below 50%",
        subtitle: "Needs review",
        barColor: "bg-terracotta/85",
        count: 0,
      },
    ];

    entries.forEach((e) => {
      if (e.accuracyPercent >= 90) bands[0].count += 1;
      else if (e.accuracyPercent >= 70) bands[1].count += 1;
      else if (e.accuracyPercent >= 50) bands[2].count += 1;
      else bands[3].count += 1;
    });

    return bands.map((b) => {
      const sharePercent =
        entries.length > 0 ? Math.round((b.count / entries.length) * 100) : 0;
      return { ...b, sharePercent };
    });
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

  return (
    <main className="mx-auto max-w-7xl space-y-12 px-5 py-12 sm:px-6 lg:px-10">
      {/* Header */}
      <header className="space-y-4">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft transition-colors hover:text-ink"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Back to instructor studio
        </Link>

        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase">
                Class Insights Report
              </p>
              {quiz && (
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    quiz.isPublished
                      ? "border-forest/20 bg-sage text-forest"
                      : "border-ochre-border bg-ochre-soft text-ochre"
                  }`}
                >
                  {quiz.isPublished ? "Published" : "Draft"}
                </span>
              )}
            </div>
            <h1 className="font-display mt-3 text-3xl leading-[1.1] font-semibold tracking-tight text-ink sm:text-4xl lg:text-5xl">
              {quiz ? quiz.title : "Assessment insights"}
            </h1>
            {quiz && (
              <p className="tabular-num mt-2.5 font-mono text-xs text-ink-soft">
                {quiz.category} · {quiz.questionCount} questions · {quiz.totalPoints} max
                pts · {formatSeconds(quiz.durationSeconds)} limit
              </p>
            )}
          </div>

          {quiz && (
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to={`/builder/${quiz.id}`}
                className="btn-press inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border-strong bg-white px-4 text-xs font-semibold text-ink hover:bg-canvas"
              >
                <FileEdit size={14} aria-hidden="true" />
                Edit quiz
              </Link>
              <Link
                to={`/arena/${quiz.id}`}
                className="btn-press inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border-strong bg-white px-4 text-xs font-semibold text-ink hover:bg-canvas"
              >
                <Play size={14} aria-hidden="true" />
                Preview arena
              </Link>
              <Link
                to={`/leaderboard?quizId=${encodeURIComponent(quiz.id)}`}
                className="btn-press cta-glide inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover"
              >
                <Trophy size={14} aria-hidden="true" />
                Leaderboard
                <ArrowUpRight
                  size={14}
                  className="cta-arrow cta-arrow-ne"
                  aria-hidden="true"
                />
              </Link>
            </div>
          )}
        </div>
      </header>

      {Boolean(error) && <ErrorBanner error={error} onRetry={loadData} />}

      {loading ? (
        <div className="space-y-6">
          <LedgerStatsSkeleton />
          <TableSkeleton rows={4} />
        </div>
      ) : (
        <>
          {/* Open Book-Press KPI Masthead */}
          <Reveal>
            <section aria-label="Assessment class summary">
              <div className="grid grid-cols-2 divide-y divide-ink/10 border-y border-ink/15 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
                <div className="py-6 pe-6">
                  <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                    Submissions
                  </p>
                  <p className="tabular-num font-display mt-2.5 text-3xl font-semibold text-ink sm:text-4xl">
                    <CountUp value={totalSubmissions} durationMs={420} />
                  </p>
                  <p className="mt-1 text-xs text-ink-soft">Completed attempts</p>
                </div>

                <div className="py-6 ps-6 lg:px-8">
                  <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                    Avg Weighted Score
                  </p>
                  <p className="tabular-num font-display mt-2.5 text-3xl font-semibold text-ink sm:text-4xl">
                    {totalSubmissions > 0 ? meanWeightedScore : "—"}
                    {totalSubmissions > 0 && quiz && (
                      <span className="ms-1 font-mono text-sm font-normal text-ink-soft">
                        / {quiz.totalPoints}
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-xs text-ink-soft">Points earned</p>
                </div>

                <div className="py-6 pe-6 lg:px-8">
                  <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                    Mean Accuracy
                  </p>
                  <p className="tabular-num font-display mt-2.5 text-3xl font-semibold text-forest sm:text-4xl">
                    {totalSubmissions > 0 ? (
                      <CountUp value={meanAccuracy} suffix="%" durationMs={480} />
                    ) : (
                      "—"
                    )}
                  </p>
                  <p className="mt-1 text-xs text-ink-soft">Correct answers share</p>
                </div>

                <div className="py-6 ps-6 lg:ps-8">
                  <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                    Fastest Completion
                  </p>
                  <p className="tabular-num font-display mt-2.5 text-3xl font-semibold text-ink sm:text-4xl">
                    {fastestSeconds !== null ? formatSeconds(fastestSeconds) : "—"}
                  </p>
                  <p className="mt-1 text-xs text-ink-soft">Quickest recorded run</p>
                </div>
              </div>
            </section>
          </Reveal>

          {/* Two-Column Publication Analytics: Deep-Forest Pass-Rate Spotlight + SVG Chart */}
          <Reveal delayMs={40}>
            <section
              aria-labelledby="score-distribution-heading"
              className="grid gap-6 lg:grid-cols-12"
            >
              {/* Deep Chalkboard-Forest Pass Rate Spotlight */}
              <div className="surface-forest-editorial relative flex flex-col justify-between overflow-hidden rounded-2xl border border-forest-deep p-7 text-white shadow-[0_20px_50px_-30px_rgba(24,44,37,0.55)] sm:p-8 lg:col-span-4">
                <EditorialBotanicalAccent className="absolute -top-6 -right-8 h-52 w-52 text-white/80" />
                <div className="relative z-10">
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-[#f4d799] uppercase">
                    Cohort Pass Rate
                  </p>
                  <p className="tabular-num font-display mt-4 text-5xl font-semibold text-white sm:text-6xl">
                    {totalSubmissions > 0 ? (
                      <CountUp value={passRate} suffix="%" durationMs={520} />
                    ) : (
                      "—"
                    )}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-white/80">
                    {totalSubmissions > 0
                      ? `Share of students achieving 50% or higher across ${totalSubmissions} graded submission${totalSubmissions === 1 ? "" : "s"}.`
                      : "Pass rate will compute once students begin submitting attempts."}
                  </p>
                </div>

                <div className="relative z-10 mt-8 border-t border-white/15 pt-4 font-mono text-xs text-white/75">
                  Threshold: ≥ 50% accuracy
                </div>
              </div>

              {/* Editorial Pure-SVG/CSS Score Distribution Chart */}
              <div className="surface-folio rounded-2xl border border-border p-7 sm:p-8 lg:col-span-8">
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase">
                      Bracket Breakdown
                    </p>
                    <h2
                      id="score-distribution-heading"
                      className="font-display mt-1 text-2xl font-semibold text-ink sm:text-3xl"
                    >
                      Score <span className="italic text-forest">distribution.</span>
                    </h2>
                  </div>
                </div>

                {totalSubmissions === 0 ? (
                  <div className="pt-6">
                    <EmptyState
                      compact
                      icon={BarChart3}
                      title="No submissions recorded yet."
                      description="As soon as students finish this timed assessment, score brackets will populate automatically."
                    />
                  </div>
                ) : (
                  <div className="mt-6 space-y-5">
                    {distribution.map((band) => (
                      <div
                        key={band.id}
                        className="grid grid-cols-12 items-center gap-3 text-sm"
                      >
                        <div className="col-span-5 sm:col-span-3">
                          <p className="tabular-num font-mono text-xs font-semibold text-ink">
                            {band.label}
                          </p>
                          <p className="text-[11px] text-ink-soft">{band.subtitle}</p>
                        </div>

                        <div className="relative col-span-5 sm:col-span-7">
                          <svg
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 h-full w-full"
                            preserveAspectRatio="none"
                            viewBox="0 0 100 16"
                          >
                            <line
                              x1="25"
                              y1="0"
                              x2="25"
                              y2="16"
                              stroke="#d5d3cb"
                              strokeWidth="0.4"
                              strokeDasharray="1.5 1.5"
                            />
                            <line
                              x1="50"
                              y1="0"
                              x2="50"
                              y2="16"
                              stroke="#d5d3cb"
                              strokeWidth="0.4"
                              strokeDasharray="1.5 1.5"
                            />
                            <line
                              x1="75"
                              y1="0"
                              x2="75"
                              y2="16"
                              stroke="#d5d3cb"
                              strokeWidth="0.4"
                              strokeDasharray="1.5 1.5"
                            />
                          </svg>

                          <div
                            className="relative h-4 w-full overflow-hidden rounded-full bg-paper-well"
                            role="img"
                            aria-label={`${band.label} (${band.subtitle}): ${band.count} student${band.count === 1 ? "" : "s"} (${band.sharePercent}% of class)`}
                          >
                            <div
                              className={`h-full rounded-full transition-[width] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${band.barColor}`}
                              style={{
                                width: `${band.count > 0 ? Math.max(4, band.sharePercent) : 0}%`,
                              }}
                            />
                          </div>
                        </div>

                        <div className="tabular-num col-span-2 text-end font-mono text-xs">
                          <span className="font-semibold text-ink">{band.count}</span>
                          <span className="ms-1 hidden text-ink-soft sm:inline">
                            ({band.sharePercent}%)
                          </span>
                        </div>
                      </div>
                    ))}

                    <div className="grid grid-cols-12 items-center gap-3 pt-1">
                      <div className="col-span-5 sm:col-span-3" />
                      <div className="tabular-num col-span-5 flex justify-between font-mono text-[10px] text-ink-soft sm:col-span-7">
                        <span>0%</span>
                        <span>25%</span>
                        <span>50%</span>
                        <span>75%</span>
                        <span>100%</span>
                      </div>
                      <div className="col-span-2" />
                    </div>
                  </div>
                )}
              </div>
            </section>
          </Reveal>

          {/* Student Submissions Ledger */}
          <Reveal delayMs={80}>
            <section aria-labelledby="submissions-table-heading" className="space-y-5">
              <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase">
                    Individual Attempts
                  </p>
                  <h2
                    id="submissions-table-heading"
                    className="font-display mt-1 text-3xl font-semibold text-ink"
                  >
                    Student submissions
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative w-full sm:w-56">
                    <label htmlFor="insights-student-search" className="sr-only">
                      Search student
                    </label>
                    <Search
                      size={15}
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-soft"
                      aria-hidden="true"
                    />
                    <input
                      id="insights-student-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter by student…"
                      className="h-11 w-full rounded-lg border border-border bg-white pr-3 pl-9 text-xs text-ink outline-none placeholder:text-gray-400 focus:border-brand focus:ring-2 focus:ring-brand/10"
                    />
                  </div>

                  <SlidingTabs<SubmissionSort>
                    items={[
                      { id: "score", label: "Score" },
                      { id: "fastest", label: "Fastest" },
                      { id: "recent", label: "Recent" },
                    ]}
                    value={sortBy}
                    onChange={setSortBy}
                    ariaLabel="Sort student submissions"
                    variant="segmented"
                  />
                </div>
              </div>

              {visibleEntries.length === 0 ? (
                <EmptyState
                  compact
                  icon={Users}
                  title={
                    entries.length === 0
                      ? "No student attempts yet."
                      : "No student matches your filter."
                  }
                  description={
                    entries.length === 0
                      ? "Share this published assessment with students to see ranked submissions here."
                      : "Try clearing the name search to view all recorded submissions."
                  }
                />
              ) : (
                <>
                  <div className="surface-folio hidden overflow-hidden rounded-2xl border border-border md:block">
                    <table className="w-full border-collapse text-start text-sm">
                      <thead>
                        <tr className="border-b border-border bg-canvas text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                          <th scope="col" className="px-6 py-4 text-start">
                            Rank
                          </th>
                          <th scope="col" className="px-4 py-4 text-start">
                            Student
                          </th>
                          <th scope="col" className="px-4 py-4 text-start">
                            Weighted Score
                          </th>
                          <th scope="col" className="px-4 py-4 text-start">
                            Accuracy
                          </th>
                          <th scope="col" className="px-4 py-4 text-start">
                            Completion Time
                          </th>
                          <th scope="col" className="px-6 py-4 text-end">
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
                              className="transition-colors hover:bg-canvas/75"
                            >
                              <td className="tabular-num px-6 py-4.5 font-mono text-xs font-semibold text-ink-soft">
                                #{entry.rank}
                              </td>
                              <td className="px-4 py-4.5 font-semibold text-ink">
                                {entry.studentName}
                              </td>
                              <td className="tabular-num px-4 py-4.5 font-mono text-xs font-semibold text-ink">
                                {entry.weightedScore}
                                <span className="font-normal text-ink-soft">
                                  {" "}
                                  / {entry.maxPoints} pts
                                </span>
                              </td>
                              <td className="tabular-num px-4 py-4.5 font-mono text-xs">
                                <div className="inline-flex items-center gap-2.5">
                                  <div className="h-1.5 w-14 overflow-hidden rounded-full bg-paper-well">
                                    <div
                                      className={`h-full rounded-full ${
                                        passed ? "bg-forest" : "bg-terracotta"
                                      }`}
                                      style={{
                                        width: `${Math.min(100, entry.accuracyPercent)}%`,
                                      }}
                                    />
                                  </div>
                                  <span
                                    className={`font-semibold ${
                                      passed ? "text-forest" : "text-terracotta"
                                    }`}
                                  >
                                    {entry.accuracyPercent}%
                                  </span>
                                </div>
                              </td>
                              <td className="tabular-num px-4 py-4.5 font-mono text-xs text-ink-soft">
                                {formatSeconds(entry.completionSeconds)}
                              </td>
                              <td className="tabular-num px-6 py-4.5 text-end font-mono text-xs text-ink-soft">
                                {new Date(entry.submittedAt).toLocaleDateString()}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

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
                              <span className="tabular-num font-mono text-xs font-semibold text-ink-soft">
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
                          <div className="tabular-num mt-2 flex items-center justify-between font-mono text-xs text-ink-soft">
                            <span>
                              {entry.weightedScore}/{entry.maxPoints} pts
                            </span>
                            <span>{formatSeconds(entry.completionSeconds)}</span>
                            <span>
                              {new Date(entry.submittedAt).toLocaleDateString()}
                            </span>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </>
              )}
            </section>
          </Reveal>
        </>
      )}
    </main>
  );
}
