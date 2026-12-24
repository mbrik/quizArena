import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpDown,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock,
  History,
  RotateCcw,
  Search,
  Sparkles,
} from "lucide-react";
import { ErrorBanner } from "../ErrorBanner";
import { LedgerStatsSkeleton, QuizBentoSkeleton } from "../LoadingSkeleton";
import { AcademicMedallion } from "../ui/AcademicMedallion";
import { CountUp } from "../ui/CountUp";
import { EditorialBotanicalAccent } from "../ui/EditorialBotanicalAccent";
import { EmptyState } from "../ui/EmptyState";
import { PaperTiltCard } from "../ui/PaperTiltCard";
import { Reveal } from "../ui/Reveal";
import { SlidingTabs } from "../ui/SlidingTabs";
import { useAuth } from "../../context/AuthContext";
import { useScrollParallax } from "../../hooks/useScrollScrub";
import { api } from "../../lib/api";
import {
  formatDurationLocalized,
  translateQuizCopy,
  translateTopic,
  useI18n,
} from "../../lib/i18n";
import { getDisplayFirstName } from "../../utils/userDisplay";
import {
  LeaderboardEntry,
  QuestionDifficulty,
  QuizSummary,
  StudentAttemptRecord,
} from "../../types/quizarena";
import { QuizLaunchModal } from "./QuizLaunchModal";

type QuizSortOption =
  | "default"
  | "difficulty-asc"
  | "difficulty-desc"
  | "duration-asc"
  | "duration-desc";

const DIFFICULTY_ORDER: Record<QuestionDifficulty, number> = {
  easy: 1,
  medium: 2,
  hard: 3,
};

export function StudentDashboard() {
  const { user } = useAuth();
  const { locale, t } = useI18n();
  const navigate = useNavigate();

  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [recentAttempts, setRecentAttempts] = useState<StudentAttemptRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<QuizSortOption>("default");

  const [pendingQuiz, setPendingQuiz] = useState<QuizSummary | null>(null);
  const lastLaunchTriggerRef = useRef<HTMLButtonElement | null>(null);

  const headerParallaxRef = useScrollParallax<HTMLDivElement>({
    amplitude: 9,
    smoothing: 0.12,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [quizList, board] = await Promise.all([
        api.listQuizzes(false),
        api.getLeaderboard().catch(() => []),
      ]);
      setQuizzes(quizList);
      setLeaderboard(board);
      setRecentAttempts(api.listRecentAttempts());
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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

  const difficultyBadgeDark = (difficulty: QuestionDifficulty = "medium") => {
    switch (difficulty) {
      case "easy":
        return {
          label: t.common.diffEasy,
          classes: "border-[#9fd4b6]/40 bg-[#1a342b]/75 text-[#ddf6e7]",
        };
      case "hard":
        return {
          label: t.common.diffHard,
          classes: "border-[#f2b8b0]/50 bg-[#8d2c20]/65 text-[#ffebe7]",
        };
      default:
        return {
          label: t.common.diffMedium,
          classes: "border-gold/45 bg-gold/20 text-[#fae6b8]",
        };
    }
  };

  const userNameLower = user?.fullName?.trim().toLowerCase() ?? "";

  const completedQuizIds = useMemo(() => {
    const set = new Set<string>();
    recentAttempts.forEach((a) => set.add(a.quizId));
    leaderboard
      .filter(
        (entry) =>
          (user?.id && entry.studentId === user.id) ||
          (userNameLower && entry.studentName.toLowerCase() === userNameLower),
      )
      .forEach((entry) => set.add(entry.quizId));
    return set;
  }, [leaderboard, recentAttempts, user?.id, userNameLower]);

  const categoryTabs = useMemo(() => {
    const counts = new Map<string, number>();
    quizzes.forEach((q) => {
      if (q.category) counts.set(q.category, (counts.get(q.category) ?? 0) + 1);
    });
    const sorted = Array.from(counts.keys()).sort();
    return [
      { id: "All", label: t.student.allTopics, count: quizzes.length },
      ...sorted.map((cat) => ({
        id: cat,
        label: translateTopic(cat, locale),
        count: counts.get(cat) ?? 0,
      })),
    ];
  }, [locale, quizzes, t.student.allTopics]);

  const filteredQuizzes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matches = quizzes.filter((quiz) => {
      const matchesCat = selectedCategory === "All" || quiz.category === selectedCategory;
      const matchesSearch =
        !q ||
        quiz.title.toLowerCase().includes(q) ||
        quiz.description.toLowerCase().includes(q) ||
        quiz.category.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });

    if (sortBy === "default") return matches;

    return [...matches].sort((a, b) => {
      switch (sortBy) {
        case "difficulty-asc":
          return (
            DIFFICULTY_ORDER[a.difficulty ?? "medium"] -
            DIFFICULTY_ORDER[b.difficulty ?? "medium"]
          );
        case "difficulty-desc":
          return (
            DIFFICULTY_ORDER[b.difficulty ?? "medium"] -
            DIFFICULTY_ORDER[a.difficulty ?? "medium"]
          );
        case "duration-asc":
          return a.durationSeconds - b.durationSeconds;
        case "duration-desc":
          return b.durationSeconds - a.durationSeconds;
        default:
          return 0;
      }
    });
  }, [quizzes, searchQuery, selectedCategory, sortBy]);

  const recommendedQuiz = useMemo(() => {
    return quizzes.find((q) => !completedQuizIds.has(q.id)) ?? quizzes[0] ?? null;
  }, [completedQuizIds, quizzes]);

  const featuredQuiz = filteredQuizzes[0] ?? null;
  const remainingQuizzes = filteredQuizzes.slice(1);

  const completedCount = completedQuizIds.size;
  const completionPercent =
    quizzes.length > 0
      ? Math.min(100, Math.round((completedCount / quizzes.length) * 100))
      : 0;

  const averageScore = useMemo(() => {
    if (recentAttempts.length > 0) {
      const sum = recentAttempts.reduce((acc, a) => acc + a.percentage, 0);
      return Math.round(sum / recentAttempts.length);
    }
    const mine = leaderboard.filter(
      (e) =>
        (user?.id && e.studentId === user.id) ||
        (userNameLower && e.studentName.toLowerCase() === userNameLower),
    );
    if (mine.length === 0) return 0;
    return Math.round(mine.reduce((acc, e) => acc + e.accuracyPercent, 0) / mine.length);
  }, [leaderboard, recentAttempts, user?.id, userNameLower]);

  const currentStreak = useMemo(() => {
    let streak = 0;
    for (const attempt of recentAttempts) {
      if (attempt.percentage >= 50) streak += 1;
      else break;
    }
    return streak;
  }, [recentAttempts]);

  const studentRank = useMemo(() => {
    const found = leaderboard.find(
      (e) =>
        (user?.id && e.studentId === user.id) ||
        (userNameLower && e.studentName.toLowerCase() === userNameLower),
    );
    return found?.rank ?? null;
  }, [leaderboard, user?.id, userNameLower]);

  const firstName = getDisplayFirstName(user);
  const hasActiveFilters =
    Boolean(searchQuery.trim()) || selectedCategory !== "All" || sortBy !== "default";

  const openLaunchModal = (quiz: QuizSummary, trigger: HTMLButtonElement | null) => {
    lastLaunchTriggerRef.current = trigger;
    setPendingQuiz(quiz);
  };

  const closeLaunchModal = useCallback(() => {
    setPendingQuiz(null);
    window.setTimeout(() => {
      lastLaunchTriggerRef.current?.focus();
    }, 0);
  }, []);

  const confirmLaunchQuiz = useCallback(
    (quiz: QuizSummary) => {
      setPendingQuiz(null);
      navigate(`/arena/${quiz.id}`);
    },
    [navigate],
  );

  const clearFilters = () => {
    setSearchQuery("");
    setSelectedCategory("All");
    setSortBy("default");
  };

  const recommendedCopy = recommendedQuiz
    ? translateQuizCopy(recommendedQuiz, locale)
    : null;
  const recommendedDuration = recommendedQuiz
    ? formatDurationLocalized(recommendedQuiz.durationSeconds, locale)
    : "";

  return (
    <main className="mx-auto max-w-7xl space-y-14 px-5 py-12 sm:px-6 lg:px-10">
      {/* Open Editorial Masthead */}
      <header className="grid gap-8 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase">
            {t.student.eyebrow}
          </p>
          <h1 className="font-display mt-3.5 text-4xl leading-[1.08] font-semibold tracking-tight text-ink sm:text-5xl lg:text-[54px]">
            {t.student.welcomePrefix}{" "}
            <span
              dir="auto"
              className="italic text-forest [unicode-bidi:isolate]"
            >
              {firstName}.
            </span>
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-soft">
            {t.student.subtitle}
          </p>
        </div>

        {/* Minimal Quick-Action Right Column */}
        <div
          ref={headerParallaxRef}
          className="flex flex-col gap-2.5 lg:col-span-5 lg:items-end"
        >
          <div className="flex flex-wrap items-center gap-3.5 lg:justify-end">
            {recommendedQuiz && recommendedCopy && (
              <button
                type="button"
                title={`${
                  completedQuizIds.has(recommendedQuiz.id)
                    ? t.student.resumePractice
                    : t.student.startNextQuiz
                }: ${recommendedCopy.title} (${recommendedDuration})`}
                aria-label={`${
                  completedQuizIds.has(recommendedQuiz.id)
                    ? t.student.resumePractice
                    : t.student.startNextQuiz
                }: ${recommendedCopy.title}, ${recommendedDuration}`}
                onClick={(event) => openLaunchModal(recommendedQuiz, event.currentTarget)}
                className="btn-press cta-glide inline-flex min-h-12 cursor-pointer items-center gap-2.5 rounded-lg bg-brand px-6 py-3 text-sm font-semibold text-white hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2"
              >
                {completedQuizIds.has(recommendedQuiz.id)
                  ? t.student.resumePractice
                  : t.student.startNextQuiz}
                <ArrowUpRight
                  size={17}
                  className="cta-arrow cta-arrow-ne"
                  aria-hidden="true"
                />
              </button>
            )}
            <Link
              to="/leaderboard"
              className="group inline-flex min-h-12 items-center gap-2 rounded-lg border border-border-strong bg-white px-5 py-3 text-sm font-semibold text-ink transition-colors hover:border-ink/40 hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2"
            >
              {t.student.viewStandings}
              <ArrowRight
                size={15}
                className="cta-arrow cta-arrow-e rtl:rotate-180"
                aria-hidden="true"
              />
            </Link>
          </div>

          {recommendedQuiz && recommendedCopy && (
            <p className="flex items-center gap-1.5 text-xs text-ink-soft lg:text-end">
              <Clock size={12} className="shrink-0 text-forest" aria-hidden="true" />
              <span className="max-w-xs truncate">
                {t.student.opensPrefix}{" "}
                <span
                  dir="auto"
                  className="font-medium text-ink [unicode-bidi:isolate]"
                >
                  {recommendedCopy.title}
                </span>{" "}
                ·{" "}
                <span className="inline-block [unicode-bidi:isolate]">
                  {recommendedDuration}
                </span>
              </span>
            </p>
          )}
        </div>
      </header>

      {/* Open Book-Press KPI Masthead */}
      <Reveal>
        <section aria-label={t.student.catalogEyebrow}>
          {loading ? (
            <LedgerStatsSkeleton />
          ) : (
            <div className="grid grid-cols-2 divide-y divide-ink/10 border-y border-ink/15 lg:grid-cols-4 lg:divide-x lg:divide-y-0 rtl:lg:divide-x-reverse">
              <div className="py-6 pe-6">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                  {t.student.kpiCompleted}
                </p>
                <p
                  dir="ltr"
                  className="tabular-num font-display mt-2.5 inline-block text-3xl font-semibold text-ink [unicode-bidi:isolate] sm:text-4xl"
                >
                  <CountUp value={completedCount} durationMs={420} />
                  <span className="ms-1.5 font-mono text-sm font-normal text-ink-soft">
                    / {quizzes.length}
                  </span>
                </p>
                <div
                  role="progressbar"
                  aria-label={t.student.kpiCompleted}
                  aria-valuenow={completedCount}
                  aria-valuemin={0}
                  aria-valuemax={Math.max(1, quizzes.length)}
                  className="mt-2.5 h-1.5 w-full max-w-[160px] overflow-hidden rounded-full bg-paper-well"
                >
                  <div
                    className="h-full rounded-full bg-forest transition-[width] duration-300"
                    style={{ width: `${completionPercent}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-ink-soft">
                  <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                    {completionPercent}%
                  </span>{" "}
                  {t.student.kpiOfPublished}
                </p>
              </div>

              <div className="py-6 ps-6 lg:px-8">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                  {t.student.kpiAvgScore}
                </p>
                <p
                  dir="ltr"
                  className="tabular-num font-display mt-2.5 inline-block text-3xl font-semibold text-forest [unicode-bidi:isolate] sm:text-4xl"
                >
                  {completedCount > 0 ? (
                    <CountUp value={averageScore} suffix="%" durationMs={480} />
                  ) : (
                    "—"
                  )}
                </p>
                <p className="mt-1.5 text-xs text-ink-soft">
                  {t.student.kpiWeightedMean}
                </p>
              </div>

              <div className="py-6 pe-6 lg:px-8">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                  {t.student.kpiActiveStreak}
                </p>
                <p className="tabular-num font-display mt-2.5 text-3xl font-semibold text-ink sm:text-4xl">
                  <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                    <CountUp value={currentStreak} durationMs={380} />
                  </span>
                  <span className="ms-1.5 font-sans text-sm font-normal text-ink-soft">
                    {currentStreak === 1
                      ? t.student.kpiQuizSingular
                      : t.student.kpiQuizPlural}
                  </span>
                </p>
                <p className="mt-1.5 text-xs text-ink-soft">{t.student.kpiInARow}</p>
              </div>

              <Link
                to="/leaderboard"
                aria-label={t.student.kpiViewBoard}
                className="group py-6 ps-6 transition-colors hover:bg-white/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest/40 lg:ps-8 lg:pe-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase group-hover:text-forest">
                    {t.student.kpiClassStanding}
                  </p>
                  <ArrowUpRight
                    size={14}
                    aria-hidden="true"
                    className="cta-arrow cta-arrow-ne text-ink-soft transition-colors group-hover:text-forest"
                  />
                </div>
                <p className="tabular-num font-display mt-2.5 text-3xl font-semibold text-ink sm:text-4xl">
                  {studentRank ? (
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                      <CountUp value={studentRank} prefix="#" durationMs={420} />
                    </span>
                  ) : (
                    <span className="text-2xl font-normal italic text-ink-soft">
                      {t.student.kpiUnranked}
                    </span>
                  )}
                </p>
                <p className="mt-1.5 text-xs text-ink-soft group-hover:text-ink">
                  {studentRank ? t.student.kpiViewBoard : t.student.kpiCompleteToRank}
                </p>
              </Link>
            </div>
          )}
        </section>
      </Reveal>

      {Boolean(error) && <ErrorBanner error={error} onRetry={loadData} />}

      {/* Available Assessments */}
      <Reveal delayMs={40}>
        <section aria-labelledby="available-quizzes-heading" className="space-y-7">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase">
                {t.student.catalogEyebrow}
              </p>
              <h2
                id="available-quizzes-heading"
                className="font-display mt-1.5 text-3xl font-semibold text-ink"
              >
                {t.student.catalogTitle}{" "}
                <span className="italic text-forest">{t.student.catalogHighlight}</span>
              </h2>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-64">
                <label htmlFor="student-quiz-search" className="sr-only">
                  {t.student.searchPlaceholder}
                </label>
                <Search
                  size={16}
                  className="pointer-events-none absolute top-1/2 start-3.5 -translate-y-1/2 text-ink-soft"
                  aria-hidden="true"
                />
                <input
                  id="student-quiz-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.student.searchPlaceholder}
                  className="h-12 w-full rounded-lg border border-border bg-white pe-4 ps-10 text-sm text-ink outline-none transition-colors placeholder:text-[#5b6068] focus:border-brand focus:ring-2 focus:ring-brand/10"
                />
              </div>

              <div className="relative w-full sm:w-56">
                <label htmlFor="student-quiz-sort" className="sr-only">
                  {t.student.sortFeatured}
                </label>
                <ArrowUpDown
                  size={14}
                  className="pointer-events-none absolute top-1/2 start-3.5 -translate-y-1/2 text-ink-soft"
                  aria-hidden="true"
                />
                <select
                  id="student-quiz-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as QuizSortOption)}
                  className="h-12 w-full cursor-pointer rounded-lg border border-border bg-white pe-3 ps-9 text-sm font-medium text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/10"
                >
                  <option value="default">{t.student.sortFeatured}</option>
                  <option value="difficulty-asc">{t.student.sortDiffAsc}</option>
                  <option value="difficulty-desc">{t.student.sortDiffDesc}</option>
                  <option value="duration-asc">{t.student.sortDurAsc}</option>
                  <option value="duration-desc">{t.student.sortDurDesc}</option>
                </select>
              </div>
            </div>
          </div>

          {!loading && quizzes.length > 0 && (
            <SlidingTabs
              items={categoryTabs}
              value={selectedCategory}
              onChange={setSelectedCategory}
              ariaLabel={t.student.allTopics}
              variant="underline"
            />
          )}

          {loading ? (
            <QuizBentoSkeleton />
          ) : filteredQuizzes.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              eyebrow={t.student.emptyEyebrow}
              title={t.student.emptyTitle}
              description={t.student.emptyDesc}
              actions={
                hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="btn-press inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-brand px-5 text-xs font-semibold text-white hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2"
                  >
                    {t.common.clearFilters}
                  </button>
                )
              }
            />
          ) : (
            <div className="space-y-6">
              {/* Signature Deep Chalkboard-Forest Featured Assessment Hero */}
              {featuredQuiz && (
                <PaperTiltCard
                  sheenTone="gold"
                  maxTilt={2.4}
                  className="surface-forest-editorial relative overflow-hidden rounded-2xl border border-forest-deep text-white shadow-[0_20px_50px_-30px_rgba(24,44,37,0.55)]"
                >
                  <EditorialBotanicalAccent className="absolute -top-6 -end-6 h-64 w-64 text-white/90" />

                  {(() => {
                    const featuredDiff = difficultyBadgeDark(featuredQuiz.difficulty);
                    const featuredCompleted = completedQuizIds.has(featuredQuiz.id);
                    const featuredCopy = translateQuizCopy(featuredQuiz, locale);
                    const featuredTopic = translateTopic(featuredQuiz.category, locale);

                    return (
                      <article className="relative z-10 grid gap-8 p-7 sm:p-10 lg:grid-cols-12 lg:items-center">
                        <div className="lg:col-span-8">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/45 bg-gold/18 px-3 py-0.5 text-[11px] font-semibold tracking-wide text-[#fae6b8]">
                              <Sparkles size={11} aria-hidden="true" />
                              {t.student.featuredBadge}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${featuredDiff.classes}`}
                            >
                              {featuredDiff.label}
                            </span>
                            <span
                              dir="auto"
                              className="text-xs font-medium text-white/85 [unicode-bidi:isolate]"
                            >
                              {featuredTopic}
                            </span>
                            {featuredCompleted && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/12 px-2.5 py-0.5 text-[11px] font-medium text-white">
                                <CheckCircle2 size={11} aria-hidden="true" />
                                {t.common.completed}
                              </span>
                            )}
                          </div>

                          <h3
                            dir="auto"
                            className="font-display mt-4 text-3xl leading-[1.15] font-semibold text-white [unicode-bidi:isolate] sm:text-4xl"
                          >
                            {featuredCopy.title}
                          </h3>
                          <p
                            dir="auto"
                            className="mt-3 max-w-2xl text-sm leading-relaxed text-white/88 [unicode-bidi:isolate] sm:text-base"
                          >
                            {featuredCopy.description}
                          </p>

                          <div className="tabular-num mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/15 pt-5 font-mono text-xs text-white/88">
                            <span>
                              <span
                                dir="ltr"
                                className="inline-block [unicode-bidi:isolate]"
                              >
                                {featuredQuiz.questionCount}
                              </span>{" "}
                              {t.common.questions}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Clock
                                size={13}
                                className="text-[#fae6b8]"
                                aria-hidden="true"
                              />
                              <span className="inline-block [unicode-bidi:isolate]">
                                {formatDurationLocalized(
                                  featuredQuiz.durationSeconds,
                                  locale,
                                )}
                              </span>
                            </span>
                            <span className="font-semibold text-white">
                              <span
                                dir="ltr"
                                className="inline-block [unicode-bidi:isolate]"
                              >
                                {featuredQuiz.totalPoints}
                              </span>{" "}
                              {t.common.weightedPts}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-col items-start justify-between gap-6 border-t border-white/15 pt-6 lg:col-span-4 lg:items-end lg:border-t-0 lg:border-s lg:pt-0 lg:ps-8">
                          <div className="flex items-center gap-3.5 rounded-xl border border-gold/30 bg-black/15 px-4 py-3">
                            <AcademicMedallion
                              tier={featuredCompleted ? "gold" : "forest"}
                              emblem={featuredCompleted ? "✓" : "Q"}
                              size={52}
                            />
                            <div className="text-start">
                              <p className="text-[10px] font-semibold tracking-[0.12em] text-[#fae6b8] uppercase">
                                {t.student.authoredBy}
                              </p>
                              <p
                                dir="auto"
                                className="mt-0.5 text-sm font-medium text-white [unicode-bidi:isolate]"
                              >
                                {featuredQuiz.createdBy}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={(event) =>
                              openLaunchModal(featuredQuiz, event.currentTarget)
                            }
                            className="btn-press cta-glide inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-semibold text-ink hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-forest lg:w-auto"
                          >
                            {featuredCompleted ? (
                              <>
                                <RotateCcw size={15} aria-hidden="true" />
                                {t.student.retryQuiz}
                              </>
                            ) : (
                              <>
                                {t.student.startQuiz}
                                <ArrowUpRight
                                  size={16}
                                  className="cta-arrow cta-arrow-ne"
                                  aria-hidden="true"
                                />
                              </>
                            )}
                          </button>
                        </div>
                      </article>
                    );
                  })()}
                </PaperTiltCard>
              )}

              {/* Remaining Quizzes — Crisp Numbered Archival Folio Cards */}
              {remainingQuizzes.length > 0 && (
                <div className="grid gap-6 md:grid-cols-2">
                  {remainingQuizzes.map((quiz, idx) => {
                    const isCompleted = completedQuizIds.has(quiz.id);
                    const diff = difficultyBadgeLight(quiz.difficulty);
                    const folioNum = String(idx + 2).padStart(2, "0");
                    const quizCopy = translateQuizCopy(quiz, locale);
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
                              {isCompleted && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-sage px-2.5 py-0.5 text-[11px] font-semibold text-forest">
                                  <CheckCircle2 size={11} aria-hidden="true" />
                                  {t.common.completed}
                                </span>
                              )}
                            </div>
                          </div>

                          <h3
                            dir="auto"
                            className="font-display mt-4 text-2xl leading-snug font-semibold text-ink [unicode-bidi:isolate]"
                          >
                            {quizCopy.title}
                          </h3>
                          <p
                            dir="auto"
                            className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-ink-soft [unicode-bidi:isolate]"
                          >
                            {quizCopy.description}
                          </p>
                        </div>

                        <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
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

                          <button
                            type="button"
                            onClick={(event) => openLaunchModal(quiz, event.currentTarget)}
                            className={`btn-press cta-glide inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2 ${
                              isCompleted
                                ? "border border-border-strong bg-white text-ink hover:bg-canvas"
                                : "bg-brand text-white hover:bg-brand-hover"
                            }`}
                          >
                            {isCompleted ? (
                              <>
                                <RotateCcw size={13} aria-hidden="true" />
                                {t.student.retryQuiz}
                              </>
                            ) : (
                              <>
                                {t.student.startQuiz}
                                <ArrowUpRight
                                  size={14}
                                  className="cta-arrow cta-arrow-ne"
                                  aria-hidden="true"
                                />
                              </>
                            )}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      </Reveal>

      {/* Recent Attempts Editorial Ledger */}
      <Reveal delayMs={80}>
        <section aria-labelledby="recent-activity-heading" className="space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase">
                {t.student.recentEyebrow}
              </p>
              <h2
                id="recent-activity-heading"
                className="font-display mt-1.5 text-3xl font-semibold text-ink"
              >
                {t.student.recentTitle}
              </h2>
            </div>
            {recentAttempts.length > 0 && (
              <span className="tabular-num font-mono text-xs text-ink-soft">
                <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                  {recentAttempts.length}
                </span>{" "}
                {t.student.recordedLabel}
              </span>
            )}
          </div>

          {recentAttempts.length === 0 ? (
            <EmptyState
              compact
              icon={History}
              title={t.student.noSessionsTitle}
              description={t.student.noSessionsDesc}
            />
          ) : (
            <div className="surface-folio overflow-hidden rounded-xl border border-border divide-y divide-border">
              {recentAttempts.slice(0, 6).map((attempt) => {
                const passed = attempt.percentage >= 50;
                const matchingQuiz = quizzes.find((q) => q.id === attempt.quizId);

                return (
                  <div
                    key={attempt.attemptId}
                    className="flex flex-col gap-4 px-6 py-4.5 transition-colors hover:bg-canvas/75 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <p
                          dir="auto"
                          className="truncate text-sm font-semibold text-ink [unicode-bidi:isolate]"
                        >
                          {attempt.quizTitle}
                        </p>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            attempt.status === "submitted"
                              ? passed
                                ? "border-forest/20 bg-sage text-forest"
                                : "border-ochre-border bg-ochre-soft text-ochre"
                              : "border-terracotta-border bg-terracotta-soft text-terracotta"
                          }`}
                        >
                          {attempt.status === "submitted"
                            ? t.student.submittedBadge
                            : t.student.autoSubmittedBadge}
                        </span>
                      </div>
                      <p className="tabular-num mt-1 font-mono text-xs text-ink-soft">
                        <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                          {attempt.correctCount}/{attempt.totalQuestions}
                        </span>{" "}
                        {t.student.correctLabel} ·{" "}
                        <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                          {attempt.durationSeconds}s
                        </span>{" "}
                        ·{" "}
                        <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                          {new Date(attempt.submittedAt).toLocaleDateString()}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-5 sm:justify-end">
                      <div className="flex items-center gap-3">
                        <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-paper-well sm:block">
                          <div
                            className={`h-full rounded-full ${
                              passed ? "bg-forest" : "bg-terracotta"
                            }`}
                            style={{ width: `${Math.min(100, attempt.percentage)}%` }}
                          />
                        </div>
                        <div className="tabular-num text-end font-mono">
                          <p className="text-sm font-semibold text-ink">
                            <span
                              dir="ltr"
                              className="inline-block [unicode-bidi:isolate]"
                            >
                              {attempt.earnedPoints}/{attempt.maxPoints}
                            </span>{" "}
                            {t.common.pts}
                          </p>
                          <p
                            dir="ltr"
                            className={`inline-block text-xs font-semibold [unicode-bidi:isolate] ${
                              passed ? "text-forest" : "text-terracotta"
                            }`}
                          >
                            {attempt.percentage}%
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/leaderboard?quizId=${encodeURIComponent(attempt.quizId)}`}
                          className="btn-press inline-flex min-h-10 items-center rounded-lg border border-border bg-white px-3.5 text-xs font-semibold text-ink hover:border-border-strong hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
                        >
                          {t.student.rankingsBtn}
                        </Link>
                        {matchingQuiz ? (
                          <button
                            type="button"
                            onClick={(event) =>
                              openLaunchModal(matchingQuiz, event.currentTarget)
                            }
                            className="btn-press inline-flex min-h-10 cursor-pointer items-center rounded-lg bg-brand px-3.5 text-xs font-semibold text-white hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
                          >
                            {t.student.retryQuiz}
                          </button>
                        ) : (
                          <Link
                            to={`/arena/${attempt.quizId}`}
                            className="btn-press inline-flex min-h-10 items-center rounded-lg bg-brand px-3.5 text-xs font-semibold text-white hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
                          >
                            {t.student.retryQuiz}
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </Reveal>

      <QuizLaunchModal
        quiz={pendingQuiz}
        isRetry={pendingQuiz ? completedQuizIds.has(pendingQuiz.id) : false}
        onCancel={closeLaunchModal}
        onConfirm={confirmLaunchQuiz}
      />
    </main>
  );
}
