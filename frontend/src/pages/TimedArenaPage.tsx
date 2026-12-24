import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Flame,
  LoaderCircle,
  Lock,
  LogOut,
  RotateCcw,
  Send,
  Trophy,
  XCircle,
} from "lucide-react";
import { ErrorBanner } from "../components/ErrorBanner";
import { AcademicMedallion, MedallionTier } from "../components/ui/AcademicMedallion";
import { CountUp } from "../components/ui/CountUp";
import { EditorialBotanicalAccent } from "../components/ui/EditorialBotanicalAccent";
import { PaperTiltCard } from "../components/ui/PaperTiltCard";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { AttemptResult, AttemptStartResponse } from "../types/quizarena";
import { ScrollProgressBar } from "../components/ui/ScrollProgressBar";

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function resolveRewardTier(percentage: number): {
  tier: MedallionTier;
  sheen: "gold" | "pewter" | "bronze" | "forest";
  emblem: string;
  label: string;
  headline: string;
  subtitle: string;
} {
  if (percentage >= 85) {
    return {
      tier: "gold",
      sheen: "gold",
      emblem: "I",
      label: "First Distinction",
      headline: "Well done.",
      subtitle: "Exceptional precision across weighted questions.",
    };
  }
  if (percentage >= 65) {
    return {
      tier: "silver",
      sheen: "pewter",
      emblem: "II",
      label: "High Merit",
      headline: "Strong round.",
      subtitle: "Solid mastery under timed exam conditions.",
    };
  }
  if (percentage >= 50) {
    return {
      tier: "bronze",
      sheen: "bronze",
      emblem: "III",
      label: "Standard Pass",
      headline: "Session complete.",
      subtitle: "Review the highlighted notes below to sharpen your score.",
    };
  }
  return {
    tier: "forest",
    sheen: "forest",
    emblem: "Q",
    label: "Attempt Recorded",
    headline: "Keep building.",
    subtitle: "Inspect each correction below before your next attempt.",
  };
}

export function TimedArenaPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useI18n();

  const [attempt, setAttempt] = useState<AttemptStartResponse | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [justSelectedKey, setJustSelectedKey] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [error, setError] = useState<unknown>(null);

  // Accessible Exit / Submit confirmation modal
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const exitTriggerRef = useRef<HTMLButtonElement | null>(null);
  const stayButtonRef = useRef<HTMLButtonElement | null>(null);

  // Per-question review accordion state on Results view
  const [expandedReviewIds, setExpandedReviewIds] = useState<Record<string, boolean>>({});

  const serverClockOffsetRef = useRef<number>(0);
  const autoSubmittedRef = useRef<boolean>(false);

  const beginAttempt = useCallback(async () => {
    if (!quizId) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setAnswers({});
    setCurrentIndex(0);
    setTabSwitchCount(0);
    setJustSelectedKey(null);
    setExpandedReviewIds({});
    setExitModalOpen(false);
    autoSubmittedRef.current = false;

    try {
      const started = await api.startAttempt(quizId);
      const serverNow = new Date(started.serverTimeUtc).getTime();
      serverClockOffsetRef.current = serverNow - Date.now();
      const expiresMs = new Date(started.expiresAt).getTime();
      const initialRemaining = Math.max(0, Math.ceil((expiresMs - serverNow) / 1000));
      setAttempt(started);
      setRemainingSeconds(initialRemaining);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [quizId]);

  useEffect(() => {
    void beginAttempt();
  }, [beginAttempt]);

  const handleSubmit = useCallback(async () => {
    if (!attempt || submitting || result) return;
    setSubmitting(true);
    setError(null);
    setExitModalOpen(false);
    try {
      const submissionResult = await api.submitAttempt(
        attempt.attemptId,
        { answers },
        user?.fullName || "Student",
      );
      setResult(submissionResult);
      window.scrollTo({ top: 0, behavior: "auto" });
      if (submissionResult.correction) {
        const initial: Record<string, boolean> = {};
        submissionResult.correction.forEach((item, idx) => {
          initial[item.questionId] = !item.isCorrect || idx === 0;
        });
        setExpandedReviewIds(initial);
      }
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }, [answers, attempt, result, submitting, user?.fullName]);

  // Server-synchronized countdown timer
  useEffect(() => {
    if (!attempt || result) return;
    const expiresMs = new Date(attempt.expiresAt).getTime();

    const timer = window.setInterval(() => {
      const estimatedServerNow = Date.now() + serverClockOffsetRef.current;
      const secsLeft = Math.max(0, Math.ceil((expiresMs - estimatedServerNow) / 1000));
      setRemainingSeconds(secsLeft);

      if (secsLeft <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        void handleSubmit();
      }
    }, 500);

    return () => window.clearInterval(timer);
  }, [attempt, handleSubmit, result]);

  // Anti-cheat tab visibility counter
  useEffect(() => {
    if (!attempt || result) return;
    const onVisibilityChange = () => {
      if (document.hidden) {
        setTabSwitchCount((prev) => prev + 1);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [attempt, result]);

  // Modal focus management
  useEffect(() => {
    if (!exitModalOpen) return;
    stayButtonRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setExitModalOpen(false);
        exitTriggerRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [exitModalOpen]);

  const activeQuestion = attempt?.questions[currentIndex];

  const selectOption = useCallback((questionId: string, optionId: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }));
    setJustSelectedKey(`${questionId}:${optionId}`);
  }, []);

  // Zero-lag keyboard shortcuts (1-4 pick option, Enter next/submit, Esc exit modal)
  useEffect(() => {
    if (!attempt || result || submitting || !activeQuestion || exitModalOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "Escape") {
        e.preventDefault();
        setExitModalOpen(true);
        return;
      }

      if (e.key >= "1" && e.key <= "4") {
        const idx = Number(e.key) - 1;
        const opt = activeQuestion.options[idx];
        if (opt) {
          e.preventDefault();
          selectOption(activeQuestion.id, opt.id);
        }
      } else if (e.key === "Enter") {
        if (
          tag === "A" ||
          (tag === "BUTTON" && target?.getAttribute("role") !== "radio")
        ) {
          return;
        }
        e.preventDefault();
        if (currentIndex < attempt.questions.length - 1) {
          setCurrentIndex((prev) => prev + 1);
        } else {
          void handleSubmit();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeQuestion,
    attempt,
    currentIndex,
    exitModalOpen,
    handleSubmit,
    result,
    selectOption,
    submitting,
  ]);

  const answeredStreak = useMemo(() => {
    if (!attempt) return 0;
    let count = 0;
    for (let i = currentIndex; i >= 0; i -= 1) {
      if (answers[attempt.questions[i].id]) count += 1;
      else break;
    }
    return count;
  }, [answers, attempt, currentIndex]);

  if (loading) {
    return (
      <main className="mx-auto flex max-w-3xl flex-col items-center justify-center px-6 py-28 text-center">
        <LoaderCircle size={28} className="animate-spin text-forest" aria-hidden="true" />
        <p className="mt-4 text-sm font-semibold text-ink">{t.arena.preparing}</p>
        <p className="mt-1 text-xs text-ink-soft">{t.arena.syncingUtc}</p>
      </main>
    );
  }

  if (error && !attempt) {
    return (
      <main className="mx-auto max-w-3xl space-y-4 px-6 py-14">
        <ErrorBanner error={error} onRetry={beginAttempt} />
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-sm font-semibold text-ink hover:underline"
        >
          <ArrowLeft size={16} className="rtl:rotate-180" aria-hidden="true" />
          {t.arena.backToDashboard}
        </Link>
      </main>
    );
  }

  /* ==========================================================================
   * RESULTS VIEW — Serene Scorecard + Deep-Forest Honors Certificate Plaque
   * ========================================================================== */
  if (result) {
    const recent = api.listRecentAttempts();
    let streak = 0;
    for (const item of recent) {
      if (item.percentage >= 50) streak += 1;
      else break;
    }

    const resultAccuracy = Math.round(
      (result.correctCount / Math.max(1, result.totalQuestions)) * 100,
    );
    const reward = resolveRewardTier(result.percentage);

    const toggleQuestion = (qId: string) => {
      setExpandedReviewIds((prev) => ({ ...prev, [qId]: !prev[qId] }));
    };

    const allExpanded = Boolean(
      result.correction &&
      result.correction.length > 0 &&
      result.correction.every((item) => expandedReviewIds[item.questionId]),
    );

    const setAllExpanded = (open: boolean) => {
      if (!result.correction) return;
      const next: Record<string, boolean> = {};
      result.correction.forEach((item) => {
        next[item.questionId] = open;
      });
      setExpandedReviewIds(next);
    };

    return (
      <>
        <ScrollProgressBar />

        <main className="animate-editorial-in mx-auto max-w-5xl space-y-12 px-5 py-12 sm:px-6">
          {/* Asymmetric Scorecard + Deep Chalkboard-Forest Honors Certificate */}
          <section className="grid gap-6 lg:grid-cols-12">
            <div className="surface-folio flex flex-col justify-between rounded-2xl border border-border p-8 sm:p-10 lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase">
                    {t.arena.scorecard}
                  </p>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                      result.status === "submitted"
                        ? "border-forest/20 bg-sage text-forest"
                        : "border-ochre-border bg-ochre-soft text-ochre"
                    }`}
                  >
                    <CheckCircle2 size={13} aria-hidden="true" />
                    {result.status === "submitted"
                      ? t.arena.submittedOnTime
                      : t.arena.autoSubmittedDeadline}
                  </span>
                </div>

                <h1 className="font-display mt-4 text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
                  <span className="italic text-forest">{reward.headline}</span>
                </h1>
                <p className="mt-2.5 text-base font-medium text-ink">
                  {result.quizTitle}
                </p>
                <p className="mt-1 text-sm text-ink-soft">{reward.subtitle}</p>

                {/* Open hairline-ruled stat ledger */}
                <div className="mt-8 grid grid-cols-2 divide-y divide-ink/10 border-y border-ink/15 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                  <div className="py-4 pe-4">
                    <p className="text-[10px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                      Score
                    </p>
                    <p className="tabular-num font-display mt-1.5 text-2xl font-semibold text-ink">
                      <CountUp value={result.earnedPoints} durationMs={500} />
                      <span className="font-mono text-xs font-normal text-ink-soft">
                        /{result.maxPoints}
                      </span>
                    </p>
                  </div>
                  <div className="py-4 ps-4 sm:px-4">
                    <p className="text-[10px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                      Accuracy
                    </p>
                    <p className="tabular-num font-display mt-1.5 text-2xl font-semibold text-forest">
                      <CountUp value={resultAccuracy} suffix="%" durationMs={540} />
                    </p>
                  </div>
                  <div className="py-4 pe-4 sm:px-4">
                    <p className="text-[10px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                      Time
                    </p>
                    <p className="tabular-num font-display mt-1.5 text-2xl font-semibold text-ink">
                      <CountUp
                        value={result.durationSeconds}
                        suffix="s"
                        durationMs={460}
                      />
                    </p>
                  </div>
                  <div className="py-4 ps-4">
                    <p className="text-[10px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                      Streak
                    </p>
                    <p className="tabular-num font-display mt-1.5 text-2xl font-semibold text-ink">
                      <CountUp value={streak} durationMs={420} />
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to={`/leaderboard?quizId=${encodeURIComponent(result.quizId)}`}
                  className="btn-press cta-glide inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2"
                >
                  <Trophy size={15} aria-hidden="true" />
                  {t.arena.viewLeaderboard}
                  <ArrowUpRight
                    size={16}
                    className="cta-arrow cta-arrow-ne"
                    aria-hidden="true"
                  />
                </Link>

                <button
                  type="button"
                  onClick={() => void beginAttempt()}
                  className="btn-press inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-white px-4 py-2.5 text-sm font-semibold text-ink hover:bg-canvas"
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  {t.arena.retryQuiz}
                </button>

                <Link
                  to="/dashboard"
                  className="btn-press inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-medium text-ink-soft hover:border-border-strong hover:text-ink"
                >
                  {t.arena.dashboard}
                </Link>
              </div>
            </div>

            {/* Museum-Grade Deep Chalkboard-Forest Honors Certificate Plaque */}
            <PaperTiltCard
              sheenTone={reward.sheen}
              maxTilt={3.5}
              className="surface-forest-editorial relative overflow-hidden rounded-2xl border border-forest-deep p-4 text-white shadow-[0_24px_56px_-30px_rgba(24,44,37,0.6)] lg:col-span-5"
            >
              <EditorialBotanicalAccent className="absolute -top-6 -right-6 h-56 w-56 text-white/85" />
              <div className="relative z-10 flex h-full flex-col items-center justify-between rounded-xl border border-gold/35 px-6 py-8 text-center">
                <p className="text-[10px] font-semibold tracking-[0.18em] text-[#f4d799] uppercase">
                  QuizArena Academic Seal
                </p>

                <div className="my-6">
                  <AcademicMedallion
                    tier={reward.tier}
                    emblem={reward.emblem}
                    size={112}
                  />
                </div>

                <div>
                  <p className="font-display text-2xl font-semibold text-white">
                    {reward.label}
                  </p>
                  <div className="mx-auto my-3 h-px w-12 bg-gold/45" />
                  <p className="tabular-num font-mono text-xs text-white/80">
                    {result.correctCount} of {result.totalQuestions} correct ·{" "}
                    {result.percentage}% weighted
                  </p>
                </div>
              </div>
            </PaperTiltCard>
          </section>

          {/* Per-Question Review Accordion */}
          <section aria-labelledby="review-heading" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase">
                  Detailed Corrections
                </p>
                <h2
                  id="review-heading"
                  className="font-display mt-1 text-3xl font-semibold text-ink"
                >
                  Question review
                </h2>
              </div>

              {result.correctionAvailable &&
                result.correction &&
                result.correction.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAllExpanded(!allExpanded)}
                    className="btn-press inline-flex min-h-9 cursor-pointer items-center rounded-lg border border-border-strong bg-white px-3.5 text-xs font-semibold text-ink hover:bg-canvas"
                  >
                    {allExpanded ? "Collapse all" : "Expand all"}
                  </button>
                )}
            </div>

            {result.correctionAvailable &&
            result.correction &&
            result.correction.length > 0 ? (
              <div className="surface-folio overflow-hidden rounded-xl border border-border divide-y divide-border">
                {result.correction.map((item, idx) => {
                  const isOpen = Boolean(expandedReviewIds[item.questionId]);
                  const studentOpt = item.options.find(
                    (o) => o.id === item.selectedOptionId,
                  );
                  const correctOpt = item.options.find(
                    (o) => o.id === item.correctOptionId,
                  );

                  return (
                    <div key={item.questionId}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleQuestion(item.questionId)}
                        className="flex min-h-15 w-full cursor-pointer items-center justify-between gap-4 px-6 py-4 text-start transition-colors hover:bg-canvas/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest/40"
                      >
                        <div className="flex min-w-0 items-start gap-3.5">
                          {item.isCorrect ? (
                            <CheckCircle2
                              size={18}
                              className="mt-0.5 shrink-0 text-forest"
                              aria-hidden="true"
                            />
                          ) : (
                            <XCircle
                              size={18}
                              className="mt-0.5 shrink-0 text-terracotta"
                              aria-hidden="true"
                            />
                          )}
                          <div className="min-w-0">
                            <span className="tabular-num font-mono text-xs text-ink-soft">
                              {String(idx + 1).padStart(2, "0")} · {item.pointsAwarded}/
                              {item.maxPoints} pts
                            </span>
                            <p className="mt-0.5 text-sm font-semibold text-ink">
                              {item.prompt}
                            </p>
                          </div>
                        </div>
                        <ChevronDown
                          size={17}
                          className={`shrink-0 text-ink-soft transition-transform duration-150 ${
                            isOpen ? "rotate-180" : ""
                          }`}
                          aria-hidden="true"
                        />
                      </button>

                      {isOpen && (
                        <div className="border-t border-border/60 bg-canvas px-6 py-5 sm:pl-14">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div
                              className={`rounded-lg border p-4 text-sm ${
                                item.isCorrect
                                  ? "border-forest/25 bg-sage/60 text-ink"
                                  : "border-terracotta-border bg-terracotta-soft text-ink"
                              }`}
                            >
                              <p className="text-[10px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                                Your answer
                              </p>
                              <p className="mt-1.5 font-medium">
                                {studentOpt ? studentOpt.label : "No answer selected"}
                              </p>
                            </div>

                            <div className="rounded-lg border border-forest/25 bg-sage/45 p-4 text-sm text-ink">
                              <p className="text-[10px] font-semibold tracking-[0.12em] text-forest uppercase">
                                Correct answer
                              </p>
                              <p className="mt-1.5 font-medium">
                                {correctOpt ? correctOpt.label : "—"}
                              </p>
                            </div>
                          </div>

                          {item.explanation && (
                            <p className="mt-4 border-s-2 border-forest/35 ps-3.5 text-xs leading-relaxed text-ink-soft">
                              <span className="font-semibold text-ink">
                                Explanation:{" "}
                              </span>
                              {item.explanation}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-white p-6 text-sm text-ink-soft">
                <div className="flex items-start gap-3">
                  <Lock
                    size={17}
                    className="mt-0.5 shrink-0 text-forest"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold text-ink">
                      Detailed answer review is currently withheld
                    </p>
                    <p className="mt-1 text-xs leading-relaxed">
                      To preserve assessment integrity while other students may still be
                      completing this quiz, per-question corrections unlock once the
                      instructor closes the session.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </section>
        </main>
      </>
    );
  }

  if (!attempt || !activeQuestion) return null;

  const answeredCount = Object.keys(answers).length;
  const totalQ = attempt.questions.length;
  const isCritical = remainingSeconds <= 20;
  const isLowTime = remainingSeconds <= 60 && !isCritical;
  const isLastQuestion = currentIndex === totalQ - 1;
  const progressPercent = Math.round(((currentIndex + 1) / Math.max(1, totalQ)) * 100);
  const timeFraction = Math.max(
    0,
    Math.min(1, remainingSeconds / Math.max(1, attempt.durationSeconds)),
  );
  const ringCircumference = 2 * Math.PI * 8;
  const ringOffset = ringCircumference * (1 - timeFraction);

  const progressFillClass = isCritical
    ? "bg-terracotta"
    : isLowTime
      ? "bg-gold"
      : "bg-forest";

  const ringStrokeHex = isCritical ? "#9a3428" : isLowTime ? "#d6a34b" : "#34554a";

  const timerToneClass = isCritical
    ? "border-terracotta-border bg-terracotta-soft text-terracotta"
    : isLowTime
      ? "border-ochre-border bg-ochre-soft text-ochre"
      : "border-border bg-canvas text-ink";

  /* ==========================================================================
   * ACTIVE TIMED QUIZ ARENA — Zero Live WebGL · Elevated Archival Exam Folio
   * ========================================================================== */
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-5 py-7 sm:px-6 sm:py-10">
      {/* Slim Sticky Progress & Circular SVG Countdown Bar */}
      <div className="sticky top-[81px] z-30 overflow-hidden rounded-xl border border-border-strong bg-white/95 backdrop-blur-xs">
        <div
          className="h-1 w-full bg-paper-well"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Assessment progress"
        >
          <div
            className={`h-full transition-[width,background-color] duration-300 ${progressFillClass}`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-ink sm:text-base">
              {attempt.quizTitle}
            </h1>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-soft">
              <Lock size={12} className="text-forest" aria-hidden="true" />
              <span className="tabular-num">
                {t.arena.serverClock} ·{" "}
                <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                  {answeredCount} / {totalQ}
                </span>{" "}
                {t.arena.answered}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            {answeredStreak >= 2 && (
              <span className="hidden items-center gap-1 rounded-full border border-forest/20 bg-sage px-2.5 py-1 font-mono text-[11px] font-semibold text-forest sm:inline-flex">
                <Flame size={12} className="text-gold" aria-hidden="true" />
                {answeredStreak} streak
              </span>
            )}

            <div
              role="timer"
              aria-live={isCritical ? "assertive" : "off"}
              className={`tabular-num inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-sm font-semibold transition-colors ${timerToneClass}`}
            >
              {/* Circular draining countdown ring */}
              <svg
                width="18"
                height="18"
                viewBox="0 0 20 20"
                className="-rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="10"
                  cy="10"
                  r="8"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.16"
                  strokeWidth="2.2"
                />
                <circle
                  cx="10"
                  cy="10"
                  r="8"
                  fill="none"
                  stroke={ringStrokeHex}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-[stroke-dashoffset] duration-500 ease-linear motion-reduce:transition-none"
                />
              </svg>
              <span>{formatClock(remainingSeconds)}</span>
              {isCritical && <span className="font-sans text-[11px]">Low</span>}
            </div>

            <button
              ref={exitTriggerRef}
              type="button"
              onClick={() => setExitModalOpen(true)}
              className="btn-press inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-semibold text-ink-soft hover:border-border-strong hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
            >
              <LogOut size={13} aria-hidden="true" />
              <span>{t.arena.exit}</span>
            </button>
          </div>
        </div>
      </div>

      {tabSwitchCount > 0 && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-ochre-border bg-ochre-soft px-4 py-3 text-xs font-medium text-ochre"
        >
          <AlertTriangle size={15} className="shrink-0" aria-hidden="true" />
          <span>
            <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
              ({tabSwitchCount}×)
            </span>{" "}
            {t.arena.tabSwitchNote}
          </span>
        </div>
      )}

      {Boolean(error) && <ErrorBanner error={error} />}

      {/* Chapter Navigator Strip + Tactile Keycaps */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Question jump">
          {attempt.questions.map((q, idx) => {
            const isCurrent = idx === currentIndex;
            const isAnswered = Boolean(answers[q.id]);
            return (
              <button
                key={q.id}
                type="button"
                aria-label={`Go to question ${idx + 1}${isAnswered ? " (answered)" : ""}`}
                aria-current={isCurrent ? "step" : undefined}
                onClick={() => setCurrentIndex(idx)}
                className={`btn-press tabular-num h-9 min-w-10 cursor-pointer rounded-lg border px-2 font-mono text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 ${
                  isCurrent
                    ? "border-brand bg-brand text-white"
                    : isAnswered
                      ? "border-forest/35 bg-sage text-forest"
                      : "border-border bg-white text-ink-soft hover:border-border-strong hover:text-ink"
                }`}
              >
                {String(idx + 1).padStart(2, "0")}
              </button>
            );
          })}
        </div>

        <div className="hidden items-center gap-2 text-xs text-ink-soft sm:inline-flex">
          <span className="inline-flex items-center gap-1">
            <kbd className="editorial-kbd">1</kbd>–<kbd className="editorial-kbd">4</kbd>
            <span>pick</span>
          </span>
          <span className="text-border-strong">·</span>
          <span className="inline-flex items-center gap-1">
            <kbd className="editorial-kbd">Enter</kbd>
            <span>{isLastQuestion ? "submit" : "next"}</span>
          </span>
          <span className="text-border-strong">·</span>
          <span className="inline-flex items-center gap-1">
            <kbd className="editorial-kbd">Esc</kbd>
            <span>exit</span>
          </span>
        </div>
      </div>

      {/* Elevated Archival Exam Folio Sheet */}
      <article className="surface-folio rounded-2xl border border-border-strong p-7 sm:p-11">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
            <p className="tabular-num font-mono text-xs font-semibold tracking-[0.1em] text-forest uppercase">
            {t.arena.question}{" "}
            <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
              {String(currentIndex + 1).padStart(2, "0")}{" "}
              <span className="text-ink-soft">/ {String(totalQ).padStart(2, "0")}</span>
            </span>
          </p>
          <span className="tabular-num rounded-full border border-border bg-canvas px-3 py-1 font-mono text-xs font-semibold text-ink">
            {activeQuestion.weight} {activeQuestion.weight === 1 ? "pt" : "pts"}
          </span>
        </div>

        <h2 className="font-display mt-7 max-w-[62ch] text-2xl leading-[1.3] font-semibold text-ink sm:text-[32px]">
          {activeQuestion.prompt}
        </h2>

        {activeQuestion.imageUrl && (
          <img
            src={activeQuestion.imageUrl}
            alt={`Illustration for question ${currentIndex + 1}`}
            className="mt-6 max-h-64 rounded-lg border border-border bg-canvas object-contain"
          />
        )}

        <div
          role="radiogroup"
          aria-label={`Answer options for question ${currentIndex + 1}`}
          className="mt-9 space-y-3"
        >
          {activeQuestion.options.map((opt, optIdx) => {
            const selected = answers[activeQuestion.id] === opt.id;
            const animate = justSelectedKey === `${activeQuestion.id}:${opt.id}`;

            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => selectOption(activeQuestion.id, opt.id)}
                className={`btn-press relative flex min-h-15 w-full cursor-pointer items-center gap-4 overflow-hidden rounded-xl border px-4.5 py-4 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 ${
                  animate ? "animate-option-select" : ""
                } ${
                  selected
                    ? "border-forest bg-sage/65 text-ink"
                    : "border-border bg-white text-ink hover:border-border-strong hover:bg-canvas/75"
                }`}
              >
                {/* Crisp left accent bar on selected option */}
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-0 left-0 w-1 transition-opacity ${
                    selected ? "bg-forest opacity-100" : "opacity-0"
                  }`}
                />
                <span
                  className={`tabular-num flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold transition-colors ${
                    selected
                      ? "border-forest bg-forest text-white"
                      : "border-border-strong border-b-2 bg-canvas text-ink-soft"
                  }`}
                >
                  {optIdx + 1}
                </span>
                <span className="flex-1 text-sm leading-relaxed font-medium sm:text-[15px]">
                  {opt.label}
                </span>
                {selected && (
                  <CheckCircle2
                    size={18}
                    className="shrink-0 text-forest"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Calm Exam Footer Controls */}
        <div className="mt-9 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
            className="btn-press inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-border-strong hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowLeft size={16} className="rtl:rotate-180" aria-hidden="true" />
            {t.arena.previous}
          </button>

          <div className="flex items-center gap-3">
            {!isLastQuestion ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((prev) => Math.min(totalQ - 1, prev + 1))}
                className="btn-press cta-glide inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2"
              >
                {t.arena.nextQuestion}
                <ArrowRight
                  size={16}
                  className="cta-arrow cta-arrow-e rtl:rotate-180"
                  aria-hidden="true"
                />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit()}
                className="btn-press inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-forest px-6 text-sm font-semibold text-white hover:bg-forest-dark disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2"
              >
                {submitting ? (
                  <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Send size={15} aria-hidden="true" />
                )}
                {t.arena.submitAnswers}{" "}
                <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                  ({answeredCount}/{totalQ})
                </span>
              </button>
            )}
          </div>
        </div>
      </article>

      {/* Editorial Exit / Submit Confirmation Dialog */}
      {exitModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-4 backdrop-blur-[2px]"
          onClick={() => {
            setExitModalOpen(false);
            exitTriggerRef.current?.focus();
          }}
        >
          <div
            className="animate-editorial-in w-full max-w-md rounded-2xl border border-border-strong bg-white p-7 shadow-[0_24px_60px_-24px_rgba(23,23,23,0.35)]"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase">
              {t.arena.leaveEyebrow}
            </p>
            <h2
              id="exit-modal-title"
              className="font-display mt-2 text-2xl font-semibold text-ink"
            >
              {t.arena.leaveTitle}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">
              <span
                dir="ltr"
                className="tabular-num inline-block font-mono font-semibold text-ink [unicode-bidi:isolate]"
              >
                {answeredCount} / {totalQ}
              </span>{" "}
              {t.arena.answered}.
            </p>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-end">
              <button
                ref={stayButtonRef}
                type="button"
                onClick={() => {
                  setExitModalOpen(false);
                  exitTriggerRef.current?.focus();
                }}
                className="btn-press inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
              >
                {t.arena.continueExam}
              </button>
              <button
                type="button"
                onClick={() => void handleSubmit()}
                className="btn-press inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-forest/30 bg-sage px-4 text-sm font-semibold text-forest hover:bg-sage/80"
              >
                {t.arena.submitNow}
              </button>
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="btn-press inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-border bg-white px-4 text-sm font-medium text-ink-soft hover:border-border-strong hover:bg-canvas hover:text-ink"
              >
                {t.arena.leave}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
