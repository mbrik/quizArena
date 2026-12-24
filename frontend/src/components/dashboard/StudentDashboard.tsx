import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  History,
  RotateCcw,
  Search,
  Trophy,
} from "lucide-react";
import { ErrorBanner } from "../ErrorBanner";
import { CardGridSkeleton } from "../LoadingSkeleton";
import { useAuth } from "../../context/AuthContext";
import { useCountUp } from "../../hooks/useCountUp";
import { api } from "../../lib/api";
import {
  HealthStatus,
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
      return { label: "Easy", classes: "bg-sage text-forest border-forest/15" };
    case "hard":
      return {
        label: "Hard",
        classes: "bg-terracotta-soft text-terracotta border-terracotta-border",
      };
    default:
      return {
        label: "Medium",
        classes: "bg-ochre-soft text-ochre border-ochre-border/80",
      };
  }
}

export function StudentDashboard() {
  const { user } = useAuth();
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [recentAttempts, setRecentAttempts] = useState<StudentAttemptRecord[]>([]);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [quizList, board, healthRes] = await Promise.all([
        api.listQuizzes(false),
        api.getLeaderboard().catch(() => []),
        api.checkHealth().catch(() => null),
      ]);
      setQuizzes(quizList);
      setLeaderboard(board);
      setHealth(healthRes);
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

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(quizzes.map((q) => q.category).filter(Boolean)),
    ).sort();
    return ["All", ...unique];
  }, [quizzes]);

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

  // Derived student KPIs from recent attempts + leaderboard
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

  const animatedCompleted = useCountUp(completedCount, 420);
  const animatedAvg = useCountUp(averageScore, 480);
  const animatedStreak = useCountUp(currentStreak, 380);
  const animatedRank = useCountUp(studentRank ?? 0, 420);

  const firstName = user?.fullName.split(" ")[0] ?? "Student";

  return (
    <main className="mx-auto max-w-7xl space-y-10 px-5 py-10 sm:px-6 lg:px-10">
      {/* Editorial Greeting Header */}
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-border pb-8">
        <div>
          <p className="text-xs font-semibold tracking-widest text-muted uppercase">
            Student Workspace
          </p>
          <h1 className="font-display mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl lg:text-[42px]">
            Welcome back, <span className="italic text-forest">{firstName}.</span>
          </h1>
          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
            Select a timed assessment below, stay focused under a server-enforced clock,
            and review your standing on the leaderboard.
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
            to="/leaderboard"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35"
          >
            <Trophy
              size={16}
              strokeWidth={1.65}
              className="text-gold"
              aria-hidden="true"
            />
            Leaderboard
          </Link>
        </div>
      </header>

      {/* Compact Stats Strip */}
      <section aria-label="Your assessment statistics">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted">
              <span>Quizzes Completed</span>
              <CheckCircle2
                size={16}
                strokeWidth={1.6}
                className="text-forest"
                aria-hidden="true"
              />
            </div>
            <p className="tabular-num mt-3 font-mono text-2xl font-semibold text-ink sm:text-3xl">
              {animatedCompleted}
              <span className="ms-1 text-sm font-normal text-muted">
                / {quizzes.length}
              </span>
            </p>
          </div>

          <div className="rounded-xl border border-border bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted">
              <span>Average Score</span>
              <Award
                size={16}
                strokeWidth={1.6}
                className="text-forest"
                aria-hidden="true"
              />
            </div>
            <p className="tabular-num mt-3 font-mono text-2xl font-semibold text-ink sm:text-3xl">
              {completedCount > 0 ? `${animatedAvg}%` : "—"}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted">
              <span>Current Streak</span>
              <Flame
                size={16}
                strokeWidth={1.6}
                className="text-gold"
                aria-hidden="true"
              />
            </div>
            <p className="tabular-num mt-3 font-mono text-2xl font-semibold text-ink sm:text-3xl">
              {animatedStreak}
              <span className="ms-1.5 font-sans text-xs font-normal text-muted">
                {currentStreak === 1 ? "session" : "sessions"}
              </span>
            </p>
          </div>

          <div className="rounded-xl border border-border bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted">
              <span>Current Rank</span>
              <Trophy
                size={16}
                strokeWidth={1.6}
                className="text-gold"
                aria-hidden="true"
              />
            </div>
            <p className="tabular-num mt-3 font-mono text-2xl font-semibold text-ink sm:text-3xl">
              {studentRank ? `#${animatedRank}` : "Unranked"}
            </p>
          </div>
        </div>
      </section>

      {Boolean(error) && <ErrorBanner error={error} onRetry={loadData} />}

      {/* Filterable Available Quizzes */}
      <section aria-labelledby="available-quizzes-heading" className="space-y-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2
              id="available-quizzes-heading"
              className="font-display text-2xl font-semibold text-ink"
            >
              Available quizzes
            </h2>
            <p className="mt-1 text-sm text-muted">
              Each assessment runs on a synchronized server timer with weighted scoring.
            </p>
          </div>

          {/* Search input matching Login input styling */}
          <div className="relative w-full md:w-72">
            <label htmlFor="student-quiz-search" className="sr-only">
              Search quizzes
            </label>
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="student-quiz-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topic or title…"
              className="h-11 w-full rounded-lg border border-border bg-white pr-4 pl-10 text-sm text-ink outline-none transition-colors placeholder:text-gray-400 focus:border-brand focus:ring-2 focus:ring-brand/10"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter quizzes by category"
          className="flex flex-wrap items-center gap-2"
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-9 cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35 ${
                  active
                    ? "border-brand bg-brand text-white"
                    : "border-border bg-white text-muted hover:border-ink/30 hover:text-ink"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {loading ? (
          <CardGridSkeleton count={3} />
        ) : filteredQuizzes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-white p-12 text-center">
            <BookOpen
              size={26}
              strokeWidth={1.5}
              className="mx-auto text-muted"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm font-semibold text-ink">No matching quizzes</p>
            <p className="mt-1 text-xs text-muted">
              Try clearing your search or switching to another topic filter.
            </p>
            {(searchQuery || selectedCategory !== "All") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategory("All");
                }}
                className="mt-4 inline-flex min-h-9 cursor-pointer items-center rounded-lg border border-border bg-white px-3.5 text-xs font-semibold text-ink hover:bg-surface"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredQuizzes.map((quiz) => {
              const isCompleted = completedQuizIds.has(quiz.id);
              const diff = difficultyBadge(quiz.difficulty);

              return (
                <article
                  key={quiz.id}
                  className="flex flex-col justify-between rounded-xl border border-border bg-white p-6 transition-colors hover:border-ink/25"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-muted">
                        {quiz.category}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${diff.classes}`}
                        >
                          {diff.label}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            isCompleted ? "bg-sage text-forest" : "bg-surface text-muted"
                          }`}
                        >
                          {isCompleted && <CheckCircle2 size={11} aria-hidden="true" />}
                          {isCompleted ? "Completed" : "New"}
                        </span>
                      </div>
                    </div>

                    <h3 className="font-display mt-3.5 text-xl font-semibold leading-snug text-ink">
                      {quiz.title}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">
                      {quiz.description}
                    </p>
                  </div>

                  <div className="mt-6 border-t border-border pt-4">
                    <div className="tabular-num mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-muted">
                      <span>{quiz.questionCount} questions</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock size={13} aria-hidden="true" />
                        {formatDuration(quiz.durationSeconds)}
                      </span>
                      <span className="font-medium text-ink">{quiz.totalPoints} pts</span>
                    </div>

                    <Link
                      to={`/arena/${quiz.id}`}
                      className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35 ${
                        isCompleted
                          ? "border border-border bg-white text-ink hover:bg-surface"
                          : "bg-brand text-white hover:bg-brand-hover"
                      }`}
                    >
                      {isCompleted ? (
                        <>
                          <RotateCcw size={15} aria-hidden="true" />
                          Practice again
                        </>
                      ) : (
                        <>
                          Start assessment
                          <ArrowUpRight size={16} aria-hidden="true" />
                        </>
                      )}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent Attempts / Activity */}
      <section aria-labelledby="recent-activity-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <History
              size={18}
              strokeWidth={1.65}
              className="text-muted"
              aria-hidden="true"
            />
            <h2
              id="recent-activity-heading"
              className="font-display text-2xl font-semibold text-ink"
            >
              Recent attempts
            </h2>
          </div>
          {recentAttempts.length > 0 && (
            <span className="tabular-num font-mono text-xs text-muted">
              {recentAttempts.length} recorded
            </span>
          )}
        </div>

        {recentAttempts.length === 0 ? (
          <div className="rounded-xl border border-border bg-white px-6 py-8 text-center">
            <p className="text-sm font-medium text-ink">No completed sessions yet.</p>
            <p className="mt-1 text-xs text-muted">
              Your finished timed assessments and scores will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border bg-white divide-y divide-border">
            {recentAttempts.slice(0, 6).map((attempt) => {
              const passed = attempt.percentage >= 50;
              return (
                <div
                  key={attempt.attemptId}
                  className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-ink">
                        {attempt.quizTitle}
                      </p>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          attempt.status === "submitted"
                            ? passed
                              ? "bg-sage text-forest"
                              : "bg-ochre-soft text-ochre"
                            : "bg-terracotta-soft text-terracotta"
                        }`}
                      >
                        {attempt.status === "submitted" ? "Submitted" : "Auto-submitted"}
                      </span>
                    </div>
                    <p className="tabular-num mt-1 font-mono text-xs text-muted">
                      {attempt.correctCount}/{attempt.totalQuestions} correct ·{" "}
                      {attempt.durationSeconds}s ·{" "}
                      {new Date(attempt.submittedAt).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="tabular-num text-end font-mono">
                      <p className="text-sm font-semibold text-ink">
                        {attempt.earnedPoints}/{attempt.maxPoints} pts
                      </p>
                      <p
                        className={`text-xs font-medium ${
                          passed ? "text-forest" : "text-terracotta"
                        }`}
                      >
                        {attempt.percentage}%
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/leaderboard?quizId=${encodeURIComponent(attempt.quizId)}`}
                        className="inline-flex min-h-9 items-center rounded-lg border border-border bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-surface"
                      >
                        Rankings
                      </Link>
                      <Link
                        to={`/arena/${attempt.quizId}`}
                        className="inline-flex min-h-9 items-center rounded-lg bg-brand px-3 text-xs font-semibold text-white transition-colors hover:bg-brand-hover"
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
    </main>
  );
}
