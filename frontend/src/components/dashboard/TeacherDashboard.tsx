import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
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
  Trophy,
  X,
} from "lucide-react";
import { ErrorBanner } from "../ErrorBanner";
import { LedgerStatsSkeleton, QuizBentoSkeleton } from "../LoadingSkeleton";
import { CountUp } from "../ui/CountUp";
import { EmptyState } from "../ui/EmptyState";
import { Reveal } from "../ui/Reveal";
import { SlidingTabs } from "../ui/SlidingTabs";
import { useAuth } from "../../context/AuthContext";
import { useScrollParallax } from "../../hooks/useScrollScrub";
import { api } from "../../lib/api";
import {
  formatDurationLocalized,
  translateTopic,
  useI18n,
} from "../../lib/i18n";
import { getDisplayFullName } from "../../utils/userDisplay";
import {
  LeaderboardEntry,
  QuestionDifficulty,
  QuizSummary,
} from "../../types/quizarena";
import { quizService } from "../../services/api/quiz.service";

type StatusFilter = "all" | "published" | "draft";

export function TeacherDashboard() {
  const { user } = useAuth();
  const { locale, t } = useI18n();
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [busyQuizId, setBusyQuizId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<QuizSummary | null>(null);
  const cancelDeleteRef = useRef<HTMLButtonElement | null>(null);

  const headerCtaRef = useScrollParallax<HTMLDivElement>({
    amplitude: 8,
    smoothing: 0.12,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [quizList, board] = await Promise.all([
        quizService.listQuizzes(),
        api.getLeaderboard().catch(() => []),
      ]);
      setQuizzes(quizList);
      setLeaderboard(board);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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

  const difficultyBadgeLight = (difficulty: QuestionDifficulty = "medium") => {
    switch (difficulty) {
      case "easy":
        return {
          label: t.common.diffEasy,
          classes: "bg-sage text-forest border-forest/20",
        };
      case "hard":
        return {
          label: t.common.diffHard,
          classes: "bg-terracotta-soft text-terracotta border-terracotta-border",
        };
      default:
        return {
          label: t.common.diffMedium,
          classes: "bg-ochre-soft text-ochre border-ochre-border",
        };
    }
  };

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

  const statusTabs = useMemo(
    () =>
      [
        { id: "all" as const, label: t.teacher.tabAll, count: quizzes.length },
        {
          id: "published" as const,
          label: t.teacher.tabPublished,
          count: publishedCount,
        },
        { id: "draft" as const, label: t.teacher.tabDraft, count: draftCount },
      ] as const,
    [
      draftCount,
      publishedCount,
      quizzes.length,
      t.teacher.tabAll,
      t.teacher.tabDraft,
      t.teacher.tabPublished,
    ],
  );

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
      const created = await quizService.duplicateQuiz(quiz.id);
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
      await quizService.deleteQuiz(target.id);
      setDeleteTarget(null);
      setNotice(`Deleted "${target.title}".`);
      await loadData();
    } catch (err) {
      setError(err);
    } finally {
      setBusyQuizId(null);
    }
  };

  const displayName = getDisplayFullName(user);

  return (
    <main className="mx-auto max-w-7xl space-y-14 px-5 py-12 sm:px-6 lg:px-10">
      {/* Open Editorial Instructor Masthead */}
      <header className="grid gap-8 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase">
            {t.teacher.eyebrow} ·{" "}
            <span dir="auto" className="inline-block [unicode-bidi:isolate]">
              {displayName}
            </span>
          </p>
          <h1 className="font-display mt-3.5 text-4xl leading-[1.08] font-semibold tracking-tight text-ink sm:text-5xl lg:text-[54px]">
            {t.teacher.title}{" "}
            <span className="italic text-forest">{t.teacher.titleHighlight}</span>
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-soft">
            {t.teacher.subtitle}
          </p>
        </div>

        <div
          ref={headerCtaRef}
          className="flex flex-wrap items-center gap-3.5 lg:col-span-5 lg:justify-end"
        >
          <Link
            to="/builder"
            className="btn-press cta-glide inline-flex min-h-12 items-center gap-2 rounded-lg bg-brand px-6 py-3 text-sm font-semibold text-white hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2"
          >
            <Plus size={16} strokeWidth={2} aria-hidden="true" />
            {t.teacher.createQuiz}
            <ArrowUpRight
              size={16}
              className="cta-arrow cta-arrow-ne"
              aria-hidden="true"
            />
          </Link>
          <Link
            to="/leaderboard"
            className="group inline-flex min-h-12 items-center gap-2 rounded-lg border border-border-strong bg-white px-5 py-3 text-sm font-semibold text-ink transition-colors hover:border-ink/40 hover:bg-canvas"
          >
            {t.teacher.leaderboard}
            <ArrowRight
              size={15}
              className="cta-arrow cta-arrow-e rtl:rotate-180"
              aria-hidden="true"
            />
          </Link>
        </div>
      </header>

      {/* Open Book-Press KPI Masthead */}
      <Reveal>
        <section aria-label={t.teacher.courseLedger}>
          {loading ? (
            <LedgerStatsSkeleton />
          ) : (
            <div className="grid grid-cols-2 divide-y divide-ink/10 border-y border-ink/15 lg:grid-cols-4 lg:divide-x lg:divide-y-0 rtl:lg:divide-x-reverse">
              <div className="py-6 pe-6">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                  {t.teacher.kpiPublished}
                </p>
                <p className="tabular-num font-display mt-2.5 text-3xl font-semibold text-ink sm:text-4xl">
                  <CountUp value={publishedCount} durationMs={420} />
                </p>
                <p className="mt-1 text-xs text-ink-soft">{t.teacher.kpiLiveStudents}</p>
              </div>

              <div className="py-6 ps-6 lg:px-8">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                  {t.teacher.kpiDrafts}
                </p>
                <p className="tabular-num font-display mt-2.5 text-3xl font-semibold text-ochre sm:text-4xl">
                  <CountUp value={draftCount} durationMs={380} />
                </p>
                <p className="mt-1 text-xs text-ink-soft">{t.teacher.kpiUnpublished}</p>
              </div>

              <div className="py-6 pe-6 lg:px-8">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                  {t.teacher.kpiSubmissions}
                </p>
                <p className="tabular-num font-display mt-2.5 text-3xl font-semibold text-ink sm:text-4xl">
                  <CountUp value={totalSubmissions} durationMs={460} />
                </p>
                <p className="mt-1 text-xs text-ink-soft">{t.teacher.kpiGraded}</p>
              </div>

              <div className="py-6 ps-6 lg:ps-8">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                  {t.teacher.kpiClassAvg}
                </p>
                <p
                  dir="ltr"
                  className="tabular-num font-display mt-2.5 inline-block text-3xl font-semibold text-forest [unicode-bidi:isolate] sm:text-4xl"
                >
                  {totalSubmissions > 0 ? (
                    <CountUp value={averageClassScore} suffix="%" durationMs={500} />
                  ) : (
                    "—"
                  )}
                </p>
                <p className="mt-1 text-xs text-ink-soft">{t.teacher.kpiMeanAccuracy}</p>
              </div>
            </div>
          )}
        </section>
      </Reveal>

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
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-forest/80 hover:bg-forest/10"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Card-Based Quiz Library (Matches Student Folio Cards) */}
      <Reveal delayMs={60}>
        <section aria-labelledby="quiz-library-heading" className="space-y-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase">
                {t.teacher.courseLedger}
              </p>
              <h2
                id="quiz-library-heading"
                className="font-display mt-1.5 text-3xl font-semibold text-ink"
              >
                {t.teacher.quizLibrary}
              </h2>
            </div>

            <div className="relative w-full md:w-72">
              <label htmlFor="teacher-quiz-search" className="sr-only">
                {t.teacher.searchPlaceholder}
              </label>
              <Search
                size={16}
                className="pointer-events-none absolute top-1/2 start-3.5 -translate-y-1/2 text-ink-soft"
                aria-hidden="true"
              />
              <input
                id="teacher-quiz-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.teacher.searchPlaceholder}
                className="h-12 w-full rounded-lg border border-border bg-white pe-4 ps-10 text-sm text-ink outline-none transition-colors placeholder:text-ink-soft/75 focus:border-brand focus:ring-2 focus:ring-brand/10"
              />
            </div>
          </div>

          <SlidingTabs<StatusFilter>
            items={statusTabs}
            value={statusFilter}
            onChange={setStatusFilter}
            ariaLabel="Filter quizzes by status"
            variant="underline"
          />

          {loading ? (
            <QuizBentoSkeleton />
          ) : filteredQuizzes.length === 0 ? (
            <EmptyState
              icon={FileText}
              eyebrow={t.teacher.quizLibrary}
              title={
                quizzes.length === 0
                  ? t.teacher.emptyNoQuizTitle
                  : t.teacher.emptyFilterTitle
              }
              description={
                quizzes.length === 0
                  ? t.teacher.emptyNoQuizDesc
                  : t.teacher.emptyFilterDesc
              }
              actions={
                <>
                  {(searchQuery || statusFilter !== "all") && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setStatusFilter("all");
                      }}
                      className="btn-press inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-border bg-white px-4 text-xs font-semibold text-ink hover:border-border-strong hover:bg-canvas"
                    >
                      {t.common.resetFilters}
                    </button>
                  )}
                  <Link
                    to="/builder"
                    className="btn-press cta-glide inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover"
                  >
                    <Plus size={14} aria-hidden="true" />
                    {t.teacher.createQuiz}
                  </Link>
                </>
              }
            />
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {filteredQuizzes.map((quiz, idx) => {
                const stat = statsByQuiz.get(quiz.id);
                const isBusy = busyQuizId === quiz.id;
                const diff = difficultyBadgeLight(quiz.difficulty);
                const folioNum = String(idx + 1).padStart(2, "0");
                const quizTopic = translateTopic(quiz.category, locale);

                return (
                  <article
                    key={quiz.id}
                    className="surface-folio group flex flex-col justify-between rounded-xl border border-border p-7 transition-colors hover:border-border-strong"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            dir="ltr"
                            className="tabular-num inline-block font-mono text-xs font-semibold text-forest [unicode-bidi:isolate]"
                          >
                            {folioNum}
                          </span>
                          <span
                            className="h-3 w-px bg-border-strong"
                            aria-hidden="true"
                          />
                          <span
                            dir="auto"
                            className="text-xs font-medium text-ink-soft [unicode-bidi:isolate]"
                          >
                            {quizTopic}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${diff.classes}`}
                          >
                            {diff.label}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${quiz.isPublished
                              ? "border-forest/20 bg-sage text-forest"
                              : "border-ochre-border bg-ochre-soft text-ochre"
                              }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${quiz.isPublished ? "bg-forest" : "bg-gold"
                                }`}
                            />
                            {quiz.isPublished
                              ? t.teacher.statusPublished
                              : t.teacher.statusDraft}
                          </span>
                        </div>
                      </div>

                      <h3 className="font-display mt-4 text-2xl leading-snug font-semibold text-ink">
                        <Link
                          to={`/builder/${quiz.id}`}
                          dir="auto"
                          className="transition-colors [unicode-bidi:isolate] hover:text-forest hover:underline"
                        >
                          {quiz.title}
                        </Link>
                      </h3>

                      <p
                        dir="auto"
                        className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-ink-soft [unicode-bidi:isolate]"
                      >
                        {quiz.description}
                      </p>
                    </div>

                    <div className="mt-6 space-y-4 border-t border-border pt-5">
                      <div className="tabular-num flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-ink-soft">
                        <span>
                          <span
                            dir="ltr"
                            className="inline-block [unicode-bidi:isolate]"
                          >
                            {quiz.questionCount}
                          </span>{" "}
                          {t.common.questions}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock size={12} aria-hidden="true" />
                          <span className="inline-block [unicode-bidi:isolate]">
                            {formatDurationLocalized(quiz.durationSeconds, locale)}
                          </span>
                        </span>
                        <span className="font-semibold text-ink">
                          <span
                            dir="ltr"
                            className="inline-block [unicode-bidi:isolate]"
                          >
                            {quiz.totalPoints}
                          </span>{" "}
                          {t.common.weightedPts}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-medium text-ink-soft">
                          {t.teacher.colClassAvg}
                        </span>
                        {stat ? (
                          <div className="flex items-center gap-2.5">
                            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-paper-well">
                              <div
                                className="h-full rounded-full bg-forest"
                                style={{
                                  width: `${Math.min(100, stat.avgAccuracy)}%`,
                                }}
                              />
                            </div>
                            <span
                              dir="ltr"
                              className="tabular-num inline-block font-mono font-semibold text-ink [unicode-bidi:isolate]"
                            >
                              {stat.avgAccuracy}% ({stat.count})
                            </span>
                          </div>
                        ) : (
                          <span className="font-mono text-ink-soft">—</span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border pt-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/builder/${quiz.id}`}
                            title={t.teacher.edit}
                            aria-label={`Edit ${quiz.title}`}
                            className="btn-press inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-brand px-3 text-xs font-semibold text-white hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
                          >
                            <FileEdit size={13} aria-hidden="true" />
                            {t.teacher.edit}
                          </Link>
                          <Link
                            to={`/insights/${quiz.id}`}
                            title={t.teacher.insights}
                            aria-label={`View class insights for ${quiz.title}`}
                            className="btn-press inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-semibold text-ink hover:border-border-strong hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
                          >
                            <BarChart3 size={13} aria-hidden="true" />
                            {t.teacher.insights}
                          </Link>
                          <Link
                            to={`/leaderboard?quizId=${encodeURIComponent(quiz.id)}`}
                            title={t.teacher.leaderboard}
                            aria-label={`View leaderboard for ${quiz.title}`}
                            className="btn-press inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-semibold text-ink hover:border-border-strong hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
                          >
                            <Trophy size={13} aria-hidden="true" />
                            {t.teacher.leaderboard}
                          </Link>
                        </div>

                        <div className="inline-flex items-center divide-x divide-border overflow-hidden rounded-lg border border-border bg-white rtl:divide-x-reverse">
                          <Link
                            to={`/arena/${quiz.id}`}
                            title="Test in student arena"
                            aria-label={`Test ${quiz.title} in student arena`}
                            className="inline-flex h-9 w-9 items-center justify-center text-ink-soft transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest/40"
                          >
                            <Play size={13} aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDuplicate(quiz)}
                            title="Duplicate quiz as draft"
                            aria-label={`Duplicate ${quiz.title}`}
                            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center text-ink-soft transition-colors hover:bg-canvas hover:text-ink disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest/40"
                          >
                            {isBusy ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <Copy size={13} aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setDeleteTarget(quiz)}
                            title="Delete quiz"
                            aria-label={`Delete ${quiz.title}`}
                            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center text-ink-soft transition-colors hover:bg-terracotta-soft hover:text-terracotta disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-terracotta/40"
                          >
                            <Trash2 size={13} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </Reveal>

      {/* Accessible Delete Confirmation Dialog */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-quiz-title"
          aria-describedby="delete-quiz-desc"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTarget(null);
          }}
        >
          <div className="animate-editorial-in w-full max-w-md rounded-2xl border border-border-strong bg-white p-7 shadow-[0_24px_60px_-24px_rgba(23,23,23,0.35)]">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-terracotta uppercase">
              {t.teacher.confirmDeletion}
            </p>
            <h2
              id="delete-quiz-title"
              dir="auto"
              className="font-display mt-2 text-2xl font-semibold text-ink [unicode-bidi:isolate]"
            >
              {t.teacher.deleteBtn}: “{deleteTarget.title}”
            </h2>
            <p
              id="delete-quiz-desc"
              className="mt-2.5 text-sm leading-relaxed text-ink-soft"
            >
              <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                {deleteTarget.questionCount}
              </span>{" "}
              {t.common.questions}.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                ref={cancelDeleteRef}
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="btn-press inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-border bg-white px-4 text-sm font-medium text-ink hover:border-border-strong hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={busyQuizId === deleteTarget.id}
                onClick={() => void confirmDelete()}
                className="btn-press inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-terracotta px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/50"
              >
                {busyQuizId === deleteTarget.id && (
                  <Loader2 size={14} className="animate-spin" />
                )}
                {t.teacher.deleteBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}