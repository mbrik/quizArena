import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Keyboard,
  LoaderCircle,
  Lock,
  LogOut,
  RotateCcw,
  Send,
  Trophy,
  XCircle,
} from "lucide-react";
import { ErrorBanner } from "../components/ErrorBanner";
import { useAuth } from "../context/AuthContext";
import { useCountUp } from "../hooks/useCountUp";
import { api } from "../lib/api";
import { AttemptResult, AttemptStartResponse } from "../types/quizarena";

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function TimedArenaPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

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

  // Accessible exit / pause confirmation modal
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
      // Pre-expand incorrect items so students can immediately learn from mistakes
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

  // Modal focus management + Escape close
  useEffect(() => {
    if (!exitModalOpen) return;
    stayButtonRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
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

  // Zero-lag keyboard shortcuts (1-4 pick option, Enter next/submit)
  useEffect(() => {
    if (!attempt || result || submitting || !activeQuestion || exitModalOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key >= "1" && e.key <= "4") {
        const idx = Number(e.key) - 1;
        const opt = activeQuestion.options[idx];
        if (opt) {
          e.preventDefault();
          selectOption(activeQuestion.id, opt.id);
        }
      } else if (e.key === "Enter") {
        // Do not hijack Enter when focused on links or navigation/action buttons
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

  const resultAccuracy = result
    ? Math.round((result.correctCount / Math.max(1, result.totalQuestions)) * 100)
    : 0;
  const animatedScore = useCountUp(result?.earnedPoints ?? 0, 500);
  const animatedAccuracy = useCountUp(resultAccuracy, 520);
  const animatedDuration = useCountUp(result?.durationSeconds ?? 0, 460);

  if (loading) {
    return (
      <main className="mx-auto flex max-w-3xl flex-col items-center justify-center px-6 py-28 text-center">
        <LoaderCircle size={28} className="animate-spin text-forest" aria-hidden="true" />
        <p className="mt-4 text-sm font-medium text-ink">
          Preparing your timed assessment…
        </p>
        <p className="mt-1 text-xs text-muted">
          Synchronizing UTC deadline with the server.
        </p>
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
          <ArrowLeft size={16} aria-hidden="true" />
          Back to dashboard
        </Link>
      </main>
    );
  }

  /* ==========================================================================
   * RESULTS VIEW — Serene Editorial Scorecard + Per-Question Review Accordion
   * ========================================================================== */
  if (result) {
    const recent = api.listRecentAttempts();
    let streak = 0;
    for (const item of recent) {
      if (item.percentage >= 50) streak += 1;
      else break;
    }

    const headlineWord =
      result.percentage >= 80
        ? "Well done."
        : result.percentage >= 50
          ? "Session complete."
          : "Keep building.";

    const toggleQuestion = (qId: string) => {
      setExpandedReviewIds((prev) => ({ ...prev, [qId]: !prev[qId] }));
    };

    return (
      <main className="animate-editorial-in mx-auto max-w-4xl space-y-8 px-5 py-10 sm:px-6">
        {/* Serene Editorial Scorecard */}
        <section className="rounded-xl border border-border bg-white p-7 sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold tracking-widest text-muted uppercase">
              Assessment Scorecard
            </p>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                result.status === "submitted"
                  ? "bg-sage text-forest"
                  : "bg-ochre-soft text-ochre"
              }`}
            >
              <CheckCircle2 size={13} aria-hidden="true" />
              {result.status === "submitted"
                ? "Submitted on time"
                : "Auto-submitted at deadline"}
            </span>
          </div>

          <h1 className="font-display mt-3 text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
            <span className="italic text-forest">{headlineWord}</span>
          </h1>
          <p className="mt-2 text-sm text-muted sm:text-base">{result.quizTitle}</p>

          {/* Monospace tabular-nums stat strip */}
          <div className="mt-8 grid grid-cols-2 gap-4 border-y border-border py-6 sm:grid-cols-4">
            <div>
              <p className="text-xs font-medium text-muted">Weighted Score</p>
              <p className="tabular-num mt-1.5 font-mono text-2xl font-semibold text-ink">
                {animatedScore}
                <span className="text-sm font-normal text-muted">
                  /{result.maxPoints}
                </span>
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted">Accuracy</p>
              <p className="tabular-num mt-1.5 font-mono text-2xl font-semibold text-forest">
                {animatedAccuracy}%
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted">Time Taken</p>
              <p className="tabular-num mt-1.5 font-mono text-2xl font-semibold text-ink">
                {animatedDuration}s
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted">Active Streak</p>
              <p className="tabular-num mt-1.5 font-mono text-2xl font-semibold text-ink">
                {streak}{" "}
                <span className="font-sans text-xs font-normal text-muted">
                  {streak === 1 ? "pass" : "passes"}
                </span>
              </p>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              to={`/leaderboard?quizId=${encodeURIComponent(result.quizId)}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
            >
              <Trophy size={16} aria-hidden="true" />
              View leaderboard
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={() => void beginAttempt()}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-surface"
            >
              <RotateCcw size={15} aria-hidden="true" />
              Retry quiz
            </button>

            <Link
              to="/dashboard"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
            >
              Back to dashboard
            </Link>
          </div>
        </section>

        {/* Per-Question Review Accordion */}
        <section aria-labelledby="review-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="review-heading"
                className="font-display text-2xl font-semibold text-ink"
              >
                Question review
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {result.correctCount} of {result.totalQuestions} questions answered
                correctly.
              </p>
            </div>
          </div>

          {result.correctionAvailable &&
          result.correction &&
          result.correction.length > 0 ? (
            <div className="overflow-hidden rounded-xl border border-border bg-white divide-y divide-border">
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
                      className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 px-6 py-4 text-start transition-colors hover:bg-surface/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest/35"
                    >
                      <div className="flex min-w-0 items-start gap-3">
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
                          <span className="tabular-num font-mono text-xs text-muted">
                            Question {idx + 1} · {item.pointsAwarded}/{item.maxPoints} pts
                          </span>
                          <p className="mt-0.5 text-sm font-medium text-ink">
                            {item.prompt}
                          </p>
                        </div>
                      </div>
                      <ChevronDown
                        size={17}
                        className={`shrink-0 text-muted transition-transform duration-150 ${
                          isOpen ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {isOpen && (
                      <div className="border-t border-border/60 bg-canvas px-6 py-5 sm:pl-14">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div
                            className={`rounded-lg border p-3.5 text-sm ${
                              item.isCorrect
                                ? "border-forest/25 bg-sage/60 text-ink"
                                : "border-terracotta-border bg-terracotta-soft text-ink"
                            }`}
                          >
                            <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                              Your answer
                            </p>
                            <p className="mt-1 font-medium">
                              {studentOpt ? studentOpt.label : "No answer selected"}
                            </p>
                          </div>

                          <div className="rounded-lg border border-forest/25 bg-sage/45 p-3.5 text-sm text-ink">
                            <p className="text-[11px] font-semibold tracking-wider text-forest uppercase">
                              Correct answer
                            </p>
                            <p className="mt-1 font-medium">
                              {correctOpt ? correctOpt.label : "—"}
                            </p>
                          </div>
                        </div>

                        {item.explanation && (
                          <p className="mt-3.5 text-xs leading-relaxed text-muted">
                            <span className="font-semibold text-ink">Note: </span>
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
            <div className="rounded-xl border border-border bg-white p-6 text-sm text-muted">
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
                    To maintain assessment fairness while other students may still be
                    completing this quiz, per-question corrections become available once
                    the instructor closes the session.
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    );
  }

  if (!attempt || !activeQuestion) return null;

  const answeredCount = Object.keys(answers).length;
  const totalQ = attempt.questions.length;
  const isCritical = remainingSeconds <= 20;
  const isLowTime = remainingSeconds <= 60 && !isCritical;
  const isLastQuestion = currentIndex === totalQ - 1;
  const progressPercent = Math.round(((currentIndex + 1) / Math.max(1, totalQ)) * 100);

  const timerToneClass = isCritical
    ? "border-terracotta-border bg-terracotta-soft text-terracotta"
    : isLowTime
      ? "border-ochre-border bg-ochre-soft text-ochre"
      : "border-border bg-white text-ink";

  /* ==========================================================================
   * ACTIVE TIMED QUIZ ARENA — Zero Live WebGL · Calm Paper-Sheet Focus Mode
   * ========================================================================== */
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-5 py-6 sm:px-6 sm:py-8">
      {/* Sticky slim progress bar & exam header */}
      <div className="sticky top-[73px] z-30 overflow-hidden rounded-xl border border-border bg-white">
        <div
          className="h-1 w-full bg-surface"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Quiz progress"
        >
          <div
            className="h-full bg-forest transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-ink sm:text-base">
              {attempt.quizTitle}
            </h1>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
              <Lock size={12} className="text-forest" aria-hidden="true" />
              Server deadline · {answeredCount} of {totalQ} answered
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              role="timer"
              aria-live={isCritical ? "assertive" : "off"}
              className={`tabular-num inline-flex items-center gap-2 rounded-lg border px-3.5 py-1.5 font-mono text-sm font-semibold transition-colors ${timerToneClass}`}
            >
              {isCritical ? (
                <AlertTriangle size={15} aria-hidden="true" />
              ) : (
                <Clock size={15} aria-hidden="true" />
              )}
              <span>{formatClock(remainingSeconds)}</span>
              {isCritical && <span className="font-sans text-[11px]">Low</span>}
            </div>

            <button
              ref={exitTriggerRef}
              type="button"
              onClick={() => setExitModalOpen(true)}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-medium text-muted transition-colors hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35"
            >
              <LogOut size={13} aria-hidden="true" />
              Exit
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
          Tab switch noted ({tabSwitchCount}×). Stay on this page until your answers are
          submitted.
        </div>
      )}

      {Boolean(error) && <ErrorBanner error={error} />}

      {/* Question Navigator Rail + Keyboard Hint */}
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
                className={`tabular-num h-9 w-9 cursor-pointer rounded-lg border font-mono text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35 ${
                  isCurrent
                    ? "border-brand bg-brand text-white"
                    : isAnswered
                      ? "border-forest/30 bg-sage text-forest"
                      : "border-border bg-white text-muted hover:border-ink/30 hover:text-ink"
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        <p className="hidden items-center gap-1.5 text-xs text-muted sm:inline-flex">
          <Keyboard size={14} aria-hidden="true" />
          Press{" "}
          <kbd className="rounded border border-border bg-white px-1.5 py-0.5 font-mono text-[11px] text-ink">
            1
          </kbd>
          –
          <kbd className="rounded border border-border bg-white px-1.5 py-0.5 font-mono text-[11px] text-ink">
            4
          </kbd>{" "}
          to answer ·{" "}
          <kbd className="rounded border border-border bg-white px-1.5 py-0.5 font-mono text-[11px] text-ink">
            Enter
          </kbd>{" "}
          to {isLastQuestion ? "submit" : "continue"}
        </p>
      </div>

      {/* Paper-sheet Question Card */}
      <article className="rounded-xl border border-border bg-white p-6 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="tabular-num text-xs font-semibold tracking-widest text-muted uppercase">
            Question {currentIndex + 1} of {totalQ}
          </p>
          <span className="tabular-num rounded-full border border-border bg-surface px-3 py-1 font-mono text-xs font-medium text-ink">
            {activeQuestion.weight} {activeQuestion.weight === 1 ? "pt" : "pts"}
          </span>
        </div>

        <h2 className="font-display mt-4 max-w-[68ch] text-2xl font-semibold leading-snug text-ink sm:text-3xl">
          {activeQuestion.prompt}
        </h2>

        {activeQuestion.imageUrl && (
          <img
            src={activeQuestion.imageUrl}
            alt={`Illustration for question ${currentIndex + 1}`}
            className="mt-6 max-h-64 rounded-lg border border-border bg-surface object-contain"
          />
        )}

        <div
          role="radiogroup"
          aria-label={`Answer options for question ${currentIndex + 1}`}
          className="mt-8 space-y-3"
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
                className={`flex min-h-14 w-full cursor-pointer items-center gap-4 rounded-xl border px-4 py-3.5 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35 ${
                  animate ? "animate-option-select" : ""
                } ${
                  selected
                    ? "border-forest bg-sage/65 text-ink"
                    : "border-border bg-white text-ink hover:border-ink/30 hover:bg-surface/70"
                }`}
              >
                <span
                  className={`tabular-num flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold transition-colors ${
                    selected
                      ? "border-forest bg-forest text-white"
                      : "border-border bg-surface text-muted"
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

        {/* Footer Controls */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-white px-4 text-sm font-medium text-ink transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Previous
          </button>

          <div className="flex items-center gap-3">
            {!isLastQuestion ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((prev) => Math.min(totalQ - 1, prev + 1))}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-brand px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
              >
                Next question
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit()}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-forest px-6 text-sm font-semibold text-white transition-colors hover:bg-forest-dark disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Send size={15} aria-hidden="true" />
                )}
                Submit answers ({answeredCount}/{totalQ})
              </button>
            )}
          </div>
        </div>
      </article>

      {/* Accessible Exit / Pause Confirmation Modal */}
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
            className="animate-editorial-in w-full max-w-md rounded-xl border border-border bg-white p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs font-semibold tracking-widest text-muted uppercase">
              Leave assessment?
            </p>
            <h2
              id="exit-modal-title"
              className="font-display mt-2 text-2xl font-semibold text-ink"
            >
              The server timer keeps running.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              You have answered{" "}
              <span className="tabular-num font-mono font-semibold text-ink">
                {answeredCount} of {totalQ}
              </span>{" "}
              questions. You can submit your current answers now, stay in the session, or
              return to the dashboard.
            </p>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-end">
              <button
                ref={stayButtonRef}
                type="button"
                onClick={() => {
                  setExitModalOpen(false);
                  exitTriggerRef.current?.focus();
                }}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
              >
                Continue exam
              </button>
              <button
                type="button"
                onClick={() => void handleSubmit()}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-forest/30 bg-sage px-4 text-sm font-semibold text-forest transition-colors hover:bg-sage/80"
              >
                Submit now
              </button>
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-border bg-white px-4 text-sm font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                Leave
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
