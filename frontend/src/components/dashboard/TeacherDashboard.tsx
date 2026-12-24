import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Copy,
  FileEdit,
  FileText,
  Loader2,
  Play,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { ErrorBanner } from "../ErrorBanner";
import { TableSkeleton } from "../LoadingSkeleton";
import { useAuth } from "../../context/AuthContext";
import { useCountUp } from "../../hooks/useCountUp";
import { api } from "../../lib/api";
import { HealthStatus, LeaderboardEntry, QuizSummary } from "../../types/quizarena";

type StatusFilter = "all" | "published" | "draft";

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  if (rem === 0) return `${mins} min`;
  return `${mins}m ${rem}s`;
}

export function TeacherDashboard() {
  const { user } = useAuth();
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [busyQuizId, setBusyQuizId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<QuizSummary | null>(null);
  const cancelDeleteRef = useRef<HTMLButtonElement | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [quizList, board, healthRes] = await Promise.all([
        api.listQuizzes(true),
        api.getLeaderboard().catch(() => []),
        api.checkHealth().catch(() => null),
      ]);
      setQuizzes(quizList);
      setLeaderboard(board);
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

  // Modal accessibility: focus cancel button & close on Escape
  useEffect(() => {
    if (!deleteTarget) return;
    cancelDeleteRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDeleteTarget(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteTarget]);

  // Group submissions per quiz
  const statsByQuiz = useMemo(() => {
    const map = new Map<string, { count: number; avgAccuracy: number }>();
    const grouped = new Map<string, LeaderboardEntry[]>();
    leaderboard.forEach((entry) => {
      const list = grouped.get(entry.quizId) ?? [];
      list.push(entry);
      grouped.set(entry.quizId, list);
    });
    grouped.forEach((entries, quizId) => {
      const avgAccuracy = Math.round(
        entries.reduce((acc, e) => acc + e.accuracyPercent, 0) / entries.length,
      );
      map.set(quizId, { count: entries.length, avgAccuracy });
    });
    return map;
  }, [leaderboard]);

  const publishedCount = useMemo(
    () => quizzes.filter((q) => q.isPublished).length,
    [quizzes],
  );
  const draftCount = useMemo(
    () => quizzes.filter((q) => !q.isPublished).length,
    [quizzes],
  );
  const totalSubmissions = leaderboard.length;
  const averageClassScore = useMemo(() => {
    if (leaderboard.length === 0) return 0;
    return Math.round(
      leaderboard.reduce((acc, e) => acc + e.accuracyPercent, 0) / leaderboard.length,
    );
  }, [leaderboard]);

  const animatedPublished = useCountUp(publishedCount, 420);
  const animatedDrafts = useCountUp(draftCount, 380);
  const animatedSubmissions = useCountUp(totalSubmissions, 460);
  const animatedAvg = useCountUp(averageClassScore, 500);

  const filteredQuizzes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quizzes.filter((quiz) => {
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "published" && quiz.isPublished) ||
        (statusFilter === "draft" && !quiz.isPublished);
      const matchesSearch =
        !q ||
        quiz.title.toLowerCase().includes(q) ||
        quiz.category.toLowerCase().includes(q) ||
        quiz.description.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [quizzes, searchQuery, statusFilter]);

  const handleDuplicate = async (quiz: QuizSummary) => {
    setBusyQuizId(quiz.id);
    setError(null);
    setNotice(null);
    try {
      const created = await api.duplicateQuiz(quiz.id);
      setNotice(`Duplicated "${quiz.title}" as draft "${created.title}".`);
      await loadData();
    } catch (err) {
      setError(err);
    } finally {
      setBusyQuizId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setBusyQuizId(target.id);
    setError(null);
    setNotice(null);
    try {
      await api.deleteQuiz(target.id);
      setDeleteTarget(null);
      setNotice(`Deleted "${target.title}".`);
      await loadData();
    } catch (err) {
      setError(err);
    } finally {
      setBusyQuizId(null);
    }
  };

  const displayName = user?.fullName ?? "Instructor";

  return (
    <main className="mx-auto max-w-7xl space-y-10 px-5 py-10 sm:px-6 lg:px-10">
      {/* Editorial Header */}
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-border pb-8">
        <div>
          <p className="text-xs font-semibold tracking-widest text-muted uppercase">
            Instructor Workspace
          </p>
          <h1 className="font-display mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl lg:text-[42px]">
            Assessments &amp; <span className="italic text-forest">authoring.</span>
          </h1>
          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
            Signed in as <span className="font-medium text-ink">{displayName}</span>.
            Author weighted quizzes, validate bulk imports, and track class performance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {health && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-forest/15 bg-sage px-3 py-1.5 text-xs font-medium text-forest">
              <Activity size={13} aria-hidden="true" />
              API {health.status} · {health.environment}
            </span>
          )}
          <Link
            to="/builder"
            className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-brand px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35 focus-visible:ring-offset-2"
          >
            <Plus size={16} strokeWidth={2} aria-hidden="true" />
            Create quiz
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Summary Metrics Strip */}
      <section aria-label="Instructor overview metrics">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted">
              <span>Published Quizzes</span>
              <CheckCircle2
                size={16}
                strokeWidth={1.6}
                className="text-forest"
                aria-hidden="true"
              />
            </div>
            <p className="tabular-num mt-3 font-mono text-2xl font-semibold text-ink sm:text-3xl">
              {animatedPublished}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted">
              <span>Drafts</span>
              <FileText
                size={16}
                strokeWidth={1.6}
                className="text-ochre"
                aria-hidden="true"
              />
            </div>
            <p className="tabular-num mt-3 font-mono text-2xl font-semibold text-ink sm:text-3xl">
              {animatedDrafts}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted">
              <span>Total Submissions</span>
              <Users
                size={16}
                strokeWidth={1.6}
                className="text-forest"
                aria-hidden="true"
              />
            </div>
            <p className="tabular-num mt-3 font-mono text-2xl font-semibold text-ink sm:text-3xl">
              {animatedSubmissions}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted">
              <span>Average Class Score</span>
              <BarChart3
                size={16}
                strokeWidth={1.6}
                className="text-gold"
                aria-hidden="true"
              />
            </div>
            <p className="tabular-num mt-3 font-mono text-2xl font-semibold text-ink sm:text-3xl">
              {totalSubmissions > 0 ? `${animatedAvg}%` : "—"}
            </p>
          </div>
        </div>
      </section>

      {Boolean(error) && <ErrorBanner error={error} onRetry={loadData} />}

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="animate-editorial-in flex items-center justify-between gap-3 rounded-xl border border-forest/20 bg-sage px-4 py-3 text-sm text-forest"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 size={16} aria-hidden="true" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-forest/80 hover:bg-forest/10"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Quiz Management Table / List */}
      <section aria-labelledby="quiz-library-heading" className="space-y-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2
              id="quiz-library-heading"
              className="font-display text-2xl font-semibold text-ink"
            >
              Quiz library
            </h2>
            <p className="mt-1 text-sm text-muted">
              Edit questions, preview the timed student flow, or inspect class score
              distributions.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <label htmlFor="teacher-quiz-search" className="sr-only">
              Search quizzes
            </label>
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="teacher-quiz-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title or topic…"
              className="h-11 w-full rounded-lg border border-border bg-white pr-4 pl-10 text-sm text-ink outline-none transition-colors placeholder:text-gray-400 focus:border-brand focus:ring-2 focus:ring-brand/10"
            />
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter quizzes by status"
          className="flex flex-wrap items-center gap-2"
        >
          {(
            [
              { id: "all", label: "All", count: quizzes.length },
              { id: "published", label: "Published", count: publishedCount },
              { id: "draft", label: "Draft", count: draftCount },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35 ${
                  active
                    ? "border-brand bg-brand text-white"
                    : "border-border bg-white text-muted hover:border-ink/30 hover:text-ink"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`tabular-num font-mono text-[11px] ${
                    active ? "text-white/80" : "text-muted"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <TableSkeleton rows={4} />
        ) : filteredQuizzes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-white p-12 text-center">
            <FileText
              size={26}
              strokeWidth={1.5}
              className="mx-auto text-muted"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm font-semibold text-ink">
              {quizzes.length === 0
                ? "No quizzes created yet"
                : "No quizzes match your current filter"}
            </p>
            <p className="mt-1 text-xs text-muted">
              {quizzes.length === 0
                ? "Start by authoring a timed assessment or importing a CSV/JSON bank."
                : "Try clearing your search query or switching to All."}
            </p>
            <div className="mt-5 flex justify-center gap-2.5">
              {(searchQuery || statusFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("all");
                  }}
                  className="inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-border bg-white px-4 text-xs font-semibold text-ink hover:bg-surface"
                >
                  Reset filters
                </button>
              )}
              <Link
                to="/builder"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover"
              >
                <Plus size={14} aria-hidden="true" />
                Create quiz
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-hidden rounded-xl border border-border bg-white md:block">
              <table className="w-full border-collapse text-start text-sm">
                <thead>
                  <tr className="border-b border-border bg-canvas text-xs font-medium text-muted">
                    <th scope="col" className="px-6 py-3.5 text-start font-medium">
                      Assessment
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-start font-medium">
                      Topic
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-start font-medium">
                      Questions
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-start font-medium">
                      Time Limit
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-start font-medium">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-start font-medium">
                      Class Avg
                    </th>
                    <th scope="col" className="px-6 py-3.5 text-end font-medium">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredQuizzes.map((quiz) => {
                    const stat = statsByQuiz.get(quiz.id);
                    const isBusy = busyQuizId === quiz.id;
                    return (
                      <tr key={quiz.id} className="transition-colors hover:bg-canvas/70">
                        <td className="max-w-xs px-6 py-4">
                          <Link
                            to={`/builder/${quiz.id}`}
                            className="font-semibold text-ink hover:text-forest hover:underline"
                          >
                            {quiz.title}
                          </Link>
                          <p className="mt-0.5 line-clamp-1 text-xs text-muted">
                            {quiz.description}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-xs text-muted">{quiz.category}</td>
                        <td className="tabular-num px-4 py-4 font-mono text-xs text-ink">
                          {quiz.questionCount}{" "}
                          <span className="text-muted">({quiz.totalPoints} pts)</span>
                        </td>
                        <td className="tabular-num px-4 py-4 font-mono text-xs text-muted">
                          <span className="inline-flex items-center gap-1">
                            <Clock size={12} aria-hidden="true" />
                            {formatDuration(quiz.durationSeconds)}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                              quiz.isPublished
                                ? "border-forest/15 bg-sage text-forest"
                                : "border-ochre-border bg-ochre-soft text-ochre"
                            }`}
                          >
                            {quiz.isPublished ? "Published" : "Draft"}
                          </span>
                        </td>
                        <td className="tabular-num px-4 py-4 font-mono text-xs">
                          {stat ? (
                            <div>
                              <span className="font-semibold text-ink">
                                {stat.avgAccuracy}%
                              </span>
                              <span className="ms-1.5 text-muted">({stat.count})</span>
                            </div>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-1">
                            <Link
                              to={`/builder/${quiz.id}`}
                              title="Edit quiz"
                              aria-label={`Edit ${quiz.title}`}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white px-2.5 text-xs font-medium text-ink transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35"
                            >
                              <FileEdit size={13} aria-hidden="true" />
                              Edit
                            </Link>
                            <Link
                              to={`/insights/${quiz.id}`}
                              title="View class insights"
                              aria-label={`View insights for ${quiz.title}`}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white px-2.5 text-xs font-medium text-ink transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35"
                            >
                              <BarChart3 size={13} aria-hidden="true" />
                              Insights
                            </Link>
                            <Link
                              to={`/arena/${quiz.id}`}
                              title="Preview in student arena"
                              aria-label={`Preview ${quiz.title} in student arena`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-white text-muted transition-colors hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35"
                            >
                              <Play size={14} aria-hidden="true" />
                            </Link>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDuplicate(quiz)}
                              title="Duplicate quiz as draft"
                              aria-label={`Duplicate ${quiz.title}`}
                              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border bg-white text-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35"
                            >
                              {isBusy ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <Copy size={14} aria-hidden="true" />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setDeleteTarget(quiz)}
                              title="Delete quiz"
                              aria-label={`Delete ${quiz.title}`}
                              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border bg-white text-muted transition-colors hover:border-terracotta-border hover:bg-terracotta-soft hover:text-terracotta disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40"
                            >
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="space-y-3 md:hidden">
              {filteredQuizzes.map((quiz) => {
                const stat = statsByQuiz.get(quiz.id);
                const isBusy = busyQuizId === quiz.id;
                return (
                  <article
                    key={quiz.id}
                    className="rounded-xl border border-border bg-white p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-xs font-medium text-muted">
                          {quiz.category}
                        </span>
                        <h3 className="font-display mt-1 text-lg font-semibold text-ink">
                          {quiz.title}
                        </h3>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                          quiz.isPublished
                            ? "border-forest/15 bg-sage text-forest"
                            : "border-ochre-border bg-ochre-soft text-ochre"
                        }`}
                      >
                        {quiz.isPublished ? "Published" : "Draft"}
                      </span>
                    </div>

                    <div className="tabular-num mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-muted">
                      <span>{quiz.questionCount} Qs</span>
                      <span>{quiz.totalPoints} pts</span>
                      <span>{formatDuration(quiz.durationSeconds)}</span>
                      <span>
                        {stat
                          ? `Avg ${stat.avgAccuracy}% (${stat.count})`
                          : "No attempts"}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
                      <Link
                        to={`/builder/${quiz.id}`}
                        className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand px-3 text-xs font-semibold text-white hover:bg-brand-hover"
                      >
                        <FileEdit size={13} aria-hidden="true" />
                        Edit
                      </Link>
                      <Link
                        to={`/insights/${quiz.id}`}
                        className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-medium text-ink hover:bg-surface"
                      >
                        <BarChart3 size={13} aria-hidden="true" />
                        Insights
                      </Link>
                      <Link
                        to={`/arena/${quiz.id}`}
                        aria-label={`Preview ${quiz.title}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-white text-ink hover:bg-surface"
                      >
                        <Play size={14} aria-hidden="true" />
                      </Link>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDuplicate(quiz)}
                        aria-label={`Duplicate ${quiz.title}`}
                        className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-border bg-white text-ink hover:bg-surface"
                      >
                        <Copy size={14} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setDeleteTarget(quiz)}
                        aria-label={`Delete ${quiz.title}`}
                        className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-terracotta-border bg-terracotta-soft text-terracotta"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Accessible Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-quiz-title"
          aria-describedby="delete-quiz-desc"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[1px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTarget(null);
          }}
        >
          <div className="animate-editorial-in w-full max-w-md rounded-xl border border-border bg-white p-6 shadow-md">
            <p className="text-xs font-semibold tracking-widest text-terracotta uppercase">
              Confirm deletion
            </p>
            <h2
              id="delete-quiz-title"
              className="font-display mt-2 text-2xl font-semibold text-ink"
            >
              Delete &ldquo;{deleteTarget.title}&rdquo;?
            </h2>
            <p id="delete-quiz-desc" className="mt-2 text-sm leading-relaxed text-muted">
              This removes the assessment and its {deleteTarget.questionCount} questions
              from your active workspace. This action cannot be undone.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                ref={cancelDeleteRef}
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-border bg-white px-4 text-sm font-medium text-ink transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyQuizId === deleteTarget.id}
                onClick={() => void confirmDelete()}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-terracotta px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/50"
              >
                {busyQuizId === deleteTarget.id && (
                  <Loader2 size={14} className="animate-spin" />
                )}
                Delete quiz
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
