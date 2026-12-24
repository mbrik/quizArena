import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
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
  LeaderboardEntry,
  QuestionDifficulty,
  QuizSummary,
  StudentAttemptRecord,
} from "../../types/quizarena";

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  if (rem === 0) return `${mins} min`;
  return `${mins}m ${rem}s`;
}

function difficultyBadge(difficulty: QuestionDifficulty = "medium") {
  switch (difficulty) {
    case "easy":
      return { label: "Easy", classes: "bg-sage text-forest border-forest/20" };
    case "hard":
      return {
        label: "Hard",
        classes: "bg-terracotta-soft text-terracotta border-terracotta-border",
      };
    default:
      return {
        label: "Medium",
        classes: "bg-ochre-soft text-ochre border-ochre-border",
      };
  }
}

export function StudentDashboard() {
  const { user } = useAuth();
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [recentAttempts, setRecentAttempts] = useState<StudentAttemptRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");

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

  const completedQuizIds = useMemo(() => {
    const set = new Set<string>();
    recentAttempts.forEach((a) => set.add(a.quizId));
    leaderboard
      .filter(
        (entry) =>
          entry.studentId === user?.id ||
          entry.studentName.toLowerCase() === user?.fullName.toLowerCase(),
      )
      .forEach((entry) => set.add(entry.quizId));
    return set;
  }, [leaderboard, recentAttempts, user?.fullName, user?.id]);

  const categoryTabs = useMemo(() => {
    const counts = new Map<string, number>();
    quizzes.forEach((q) => {
      if (q.category) counts.set(q.category, (counts.get(q.category) ?? 0) + 1);
    });
    const sorted = Array.from(counts.keys()).sort();
    return [
      { id: "All", label: "All topics", count: quizzes.length },
      ...sorted.map((cat) => ({ id: cat, label: cat, count: counts.get(cat) ?? 0 })),
    ];
  }, [quizzes]);

  const filteredQuizzes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quizzes.filter((quiz) => {
      const matchesCat = selectedCategory === "All" || quiz.category === selectedCategory;
      const matchesSearch =
        !q ||
        quiz.title.toLowerCase().includes(q) ||
        quiz.description.toLowerCase().includes(q) ||
        quiz.category.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [quizzes, searchQuery, selectedCategory]);

  const recommendedQuiz = useMemo(() => {
    return quizzes.find((q) => !completedQuizIds.has(q.id)) ?? quizzes[0] ?? null;
  }, [completedQuizIds, quizzes]);

  const featuredQuiz = filteredQuizzes[0] ?? null;
  const remainingQuizzes = filteredQuizzes.slice(1);

  const completedCount = completedQuizIds.size;
  const averageScore = useMemo(() => {
    if (recentAttempts.length > 0) {
      const sum = recentAttempts.reduce((acc, a) => acc + a.percentage, 0);
      return Math.round(sum / recentAttempts.length);
    }
    const mine = leaderboard.filter(
      (e) =>
        e.studentId === user?.id ||
        e.studentName.toLowerCase() === user?.fullName.toLowerCase(),
    );
    if (mine.length === 0) return 0;
    return Math.round(mine.reduce((acc, e) => acc + e.accuracyPercent, 0) / mine.length);
  }, [leaderboard, recentAttempts, user?.fullName, user?.id]);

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
        e.studentId === user?.id ||
        e.studentName.toLowerCase() === user?.fullName.toLowerCase(),
    );
    return found?.rank ?? null;
  }, [leaderboard, user?.fullName, user?.id]);

  const firstName = user?.fullName.split(" ")[0] ?? "Student";

  return (
    <main className="mx-auto max-w-7xl space-y-14 px-5 py-12 sm:px-6 lg:px-10">
      {/* Open Editorial Masthead */}
      <header className="grid gap-8 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase">
            Student Workspace · Timed Assessments
          </p>
          <h1 className="font-display mt-3.5 text-4xl leading-[1.08] font-semibold tracking-tight text-ink sm:text-5xl lg:text-[54px]">
            Welcome back, <span className="italic text-forest">{firstName}.</span>
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-soft">
            Choose an evaluation below, work calmly against a server-enforced clock, and
            track your weighted standing on the class leaderboard.
          </p>
        </div>

        {/* Minimal Quick-Action Right Column (no heavy boxed clutter) */}
        <div
          ref={headerParallaxRef}
          className="flex flex-wrap items-center gap-4 lg:col-span-5 lg:justify-end"
        >
          {recommendedQuiz && (
            <Link
              to={`/arena/${recommendedQuiz.id}`}
              className="btn-press cta-glide inline-flex min-h-12 items-center gap-2.5 rounded-lg bg-brand px-6 py-3 text-sm font-semibold text-white hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2"
            >
              {completedQuizIds.has(recommendedQuiz.id)
                ? "Resume practice"
                : "Start next quiz"}
              <ArrowUpRight
                size={17}
                className="cta-arrow cta-arrow-ne"
                aria-hidden="true"
              />
            </Link>
          )}
          <Link
            to="/leaderboard"
            className="group inline-flex min-h-12 items-center gap-2 rounded-lg border border-border-strong bg-white px-5 py-3 text-sm font-semibold text-ink transition-colors hover:border-ink/40 hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
          >
            View standings
            <ArrowRight size={15} className="cta-arrow cta-arrow-e" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Open Book-Press KPI Masthead (Hairline-ruled directly on paper, zero boxed walls) */}
      <Reveal>
        <section aria-label="Your assessment ledger">
          {loading ? (
            <LedgerStatsSkeleton />
          ) : (
            <div className="grid grid-cols-2 divide-y divide-ink/10 border-y border-ink/15 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
              <div className="py-6 pe-6">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                  Completed
                </p>
                <p className="tabular-num font-display mt-2.5 text-3xl font-semibold text-ink sm:text-4xl">
                  <CountUp value={completedCount} durationMs={420} />
                  <span className="ms-1.5 font-mono text-sm font-normal text-ink-soft">
                    / {quizzes.length}
                  </span>
                </p>
                <p className="mt-1 text-xs text-ink-soft">Published assessments</p>
              </div>

              <div className="py-6 ps-6 lg:px-8">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                  Average Score
                </p>
                <p className="tabular-num font-display mt-2.5 text-3xl font-semibold text-forest sm:text-4xl">
                  {completedCount > 0 ? (
                    <CountUp value={averageScore} suffix="%" durationMs={480} />
                  ) : (
                    "—"
                  )}
                </p>
                <p className="mt-1 text-xs text-ink-soft">Weighted mean accuracy</p>
              </div>

              <div className="py-6 pe-6 lg:px-8">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                  Active Streak
                </p>
                <p className="tabular-num font-display mt-2.5 text-3xl font-semibold text-ink sm:text-4xl">
                  <CountUp value={currentStreak} durationMs={380} />
                  <span className="ms-1.5 font-sans text-sm font-normal text-ink-soft">
                    {currentStreak === 1 ? "pass" : "passes"}
                  </span>
                </p>
                <p className="mt-1 text-xs text-ink-soft">Consecutive sessions ≥ 50%</p>
              </div>

              <div className="py-6 ps-6 lg:ps-8">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                  Class Standing
                </p>
                <p className="tabular-num font-display mt-2.5 text-3xl font-semibold text-ink sm:text-4xl">
                  {studentRank ? (
                    <CountUp value={studentRank} prefix="#" durationMs={420} />
                  ) : (
                    <span className="text-2xl font-normal italic text-ink-soft">
                      Unranked
                    </span>
                  )}
                </p>
                <p className="mt-1 text-xs text-ink-soft">
                  {studentRank ? "Across active assessments" : "Complete a quiz to rank"}
                </p>
              </div>
            </div>
          )}
        </section>
      </Reveal>

      {Boolean(error) && <ErrorBanner error={error} onRetry={loadData} />}

      {/* Available Assessments: Signature Deep-Forest Featured Hero + Numbered Archival Cards */}
      <Reveal delayMs={40}>
        <section aria-labelledby="available-quizzes-heading" className="space-y-7">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase">
                Assessment Catalog
              </p>
              <h2
                id="available-quizzes-heading"
                className="font-display mt-1.5 text-3xl font-semibold text-ink"
              >
                Available <span className="italic text-forest">evaluations.</span>
              </h2>
            </div>

            <div className="relative w-full md:w-72">
              <label htmlFor="student-quiz-search" className="sr-only">
                Search quizzes
              </label>
              <Search
                size={16}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-soft"
                aria-hidden="true"
              />
              <input
                id="student-quiz-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search topic or title…"
                className="h-12 w-full rounded-lg border border-border bg-white pr-4 pl-10 text-sm text-ink outline-none transition-colors placeholder:text-gray-400 focus:border-brand focus:ring-2 focus:ring-brand/10"
              />
            </div>
          </div>

          {!loading && quizzes.length > 0 && (
            <SlidingTabs
              items={categoryTabs}
              value={selectedCategory}
              onChange={setSelectedCategory}
              ariaLabel="Filter quizzes by topic"
              variant="underline"
            />
          )}

          {loading ? (
            <QuizBentoSkeleton />
          ) : filteredQuizzes.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              eyebrow="Catalog Filter"
              title="No matching assessments found."
              description="Try clearing your search terms or switching back to all topics to browse available timed quizzes."
              actions={
                (searchQuery || selectedCategory !== "All") && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSelectedCategory("All");
                    }}
                    className="btn-press inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover"
                  >
                    Reset filters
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
                  <EditorialBotanicalAccent className="absolute -top-6 -right-6 h-64 w-64 text-white/90" />

                  <article className="relative z-10 grid gap-8 p-7 sm:p-10 lg:grid-cols-12 lg:items-center">
                    <div className="lg:col-span-8">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/15 px-3 py-0.5 text-[11px] font-semibold tracking-wide text-[#f4d799]">
                          <Sparkles size={11} aria-hidden="true" />
                          Featured Assessment
                        </span>
                        <span className="text-xs font-medium text-white/75">
                          {featuredQuiz.category}
                        </span>
                        {completedQuizIds.has(featuredQuiz.id) && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-white">
                            <CheckCircle2 size={11} aria-hidden="true" />
                            Completed
                          </span>
                        )}
                      </div>

                      <h3 className="font-display mt-4 text-3xl leading-[1.15] font-semibold text-white sm:text-4xl">
                        {featuredQuiz.title}
                      </h3>
                      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/80 sm:text-base">
                        {featuredQuiz.description}
                      </p>

                      <div className="tabular-num mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/15 pt-5 font-mono text-xs text-white/80">
                        <span>{featuredQuiz.questionCount} questions</span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock
                            size={13}
                            className="text-[#f4d799]"
                            aria-hidden="true"
                          />
                          {formatDuration(featuredQuiz.durationSeconds)} limit
                        </span>
                        <span className="font-semibold text-white">
                          {featuredQuiz.totalPoints} weighted pts
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-start justify-between gap-6 border-t border-white/15 pt-6 lg:col-span-4 lg:items-end lg:border-t-0 lg:border-s lg:pt-0 lg:ps-8">
                      <div className="flex items-center gap-3.5 rounded-xl border border-gold/30 bg-black/15 px-4 py-3">
                        <AcademicMedallion
                          tier={completedQuizIds.has(featuredQuiz.id) ? "gold" : "forest"}
                          emblem={completedQuizIds.has(featuredQuiz.id) ? "✓" : "Q"}
                          size={52}
                        />
                        <div className="text-start">
                          <p className="text-[10px] font-semibold tracking-[0.12em] text-[#f4d799] uppercase">
                            Authored By
                          </p>
                          <p className="mt-0.5 text-sm font-medium text-white">
                            {featuredQuiz.createdBy}
                          </p>
                        </div>
                      </div>

                      <Link
                        to={`/arena/${featuredQuiz.id}`}
                        className="btn-press cta-glide inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-semibold text-ink hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-forest lg:w-auto"
                      >
                        {completedQuizIds.has(featuredQuiz.id) ? (
                          <>
                            <RotateCcw size={15} aria-hidden="true" />
                            Practice again
                          </>
                        ) : (
                          <>
                            Start assessment
                            <ArrowUpRight
                              size={16}
                              className="cta-arrow cta-arrow-ne"
                              aria-hidden="true"
                            />
                          </>
                        )}
                      </Link>
                    </div>
                  </article>
                </PaperTiltCard>
              )}

              {/* Remaining Quizzes — Crisp Numbered Archival Folio Cards */}
              {remainingQuizzes.length > 0 && (
                <div className="grid gap-6 md:grid-cols-2">
                  {remainingQuizzes.map((quiz, idx) => {
                    const isCompleted = completedQuizIds.has(quiz.id);
                    const diff = difficultyBadge(quiz.difficulty);
                    const folioNum = String(idx + 2).padStart(2, "0");

                    return (
                      <article
                        key={quiz.id}
                        className="surface-folio group flex flex-col justify-between rounded-xl border border-border p-7 transition-colors hover:border-border-strong"
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span className="tabular-num font-mono text-xs font-semibold text-forest">
                                {folioNum}
                              </span>
                              <span
                                className="h-3 w-px bg-border-strong"
                                aria-hidden="true"
                              />
                              <span className="text-xs font-medium text-ink-soft">
                                {quiz.category}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${diff.classes}`}
                              >
                                {diff.label}
                              </span>
                              {isCompleted && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-sage px-2.5 py-0.5 text-[11px] font-semibold text-forest">
                                  <CheckCircle2 size={11} aria-hidden="true" />
                                  Done
                                </span>
                              )}
                            </div>
                          </div>

                          <h3 className="font-display mt-4 text-2xl leading-snug font-semibold text-ink">
                            {quiz.title}
                          </h3>
                          <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-ink-soft">
                            {quiz.description}
                          </p>
                        </div>

                        <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
                          <div className="tabular-num flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-ink-soft">
                            <span>{quiz.questionCount} Qs</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock size={12} aria-hidden="true" />
                              {formatDuration(quiz.durationSeconds)}
                            </span>
                            <span className="font-semibold text-ink">
                              {quiz.totalPoints} pts
                            </span>
                          </div>

                          <Link
                            to={`/arena/${quiz.id}`}
                            className={`btn-press cta-glide inline-flex min-h-10 items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 ${
                              isCompleted
                                ? "border border-border bg-white text-ink hover:border-border-strong hover:bg-canvas"
                                : "bg-brand text-white hover:bg-brand-hover"
                            }`}
                          >
                            {isCompleted ? (
                              <>
                                <RotateCcw size={13} aria-hidden="true" />
                                Retry
                              </>
                            ) : (
                              <>
                                Begin quiz
                                <ArrowUpRight
                                  size={14}
                                  className="cta-arrow cta-arrow-ne"
                                  aria-hidden="true"
                                />
                              </>
                            )}
                          </Link>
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
                Session Archive
              </p>
              <h2
                id="recent-activity-heading"
                className="font-display mt-1.5 text-3xl font-semibold text-ink"
              >
                Recent attempts
              </h2>
            </div>
            {recentAttempts.length > 0 && (
              <span className="tabular-num font-mono text-xs text-ink-soft">
                {recentAttempts.length} recorded
              </span>
            )}
          </div>

          {recentAttempts.length === 0 ? (
            <EmptyState
              compact
              icon={History}
              title="No completed sessions yet."
              description="Finish any timed assessment above and your weighted score, accuracy, and timing will be recorded here."
            />
          ) : (
            <div className="surface-folio overflow-hidden rounded-xl border border-border divide-y divide-border">
              {recentAttempts.slice(0, 6).map((attempt) => {
                const passed = attempt.percentage >= 50;
                return (
                  <div
                    key={attempt.attemptId}
                    className="flex flex-col gap-4 px-6 py-4.5 transition-colors hover:bg-canvas/75 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <p className="truncate text-sm font-semibold text-ink">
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
                            ? "Submitted"
                            : "Auto-submitted"}
                        </span>
                      </div>
                      <p className="tabular-num mt-1 font-mono text-xs text-ink-soft">
                        {attempt.correctCount}/{attempt.totalQuestions} correct ·{" "}
                        {attempt.durationSeconds}s ·{" "}
                        {new Date(attempt.submittedAt).toLocaleDateString()}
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
                            {attempt.earnedPoints}/{attempt.maxPoints} pts
                          </p>
                          <p
                            className={`text-xs font-semibold ${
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
                          className="btn-press inline-flex min-h-10 items-center rounded-lg border border-border bg-white px-3.5 text-xs font-semibold text-ink hover:border-border-strong hover:bg-canvas"
                        >
                          Rankings
                        </Link>
                        <Link
                          to={`/arena/${attempt.quizId}`}
                          className="btn-press inline-flex min-h-10 items-center rounded-lg bg-brand px-3.5 text-xs font-semibold text-white hover:bg-brand-hover"
                        >
                          Retry
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </Reveal>
    </main>
  );
}
