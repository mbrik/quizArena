import { useEffect, useRef } from "react";
import { ArrowUpRight, Clock, HelpCircle, Lock, ShieldAlert, X } from "lucide-react";
import {
  formatDurationLocalized,
  translateQuizCopy,
  translateTopic,
  useI18n,
} from "../../lib/i18n";
import type { QuestionDifficulty, QuizSummary } from "../../types/quizarena";

interface QuizLaunchModalProps {
  quiz: QuizSummary | null;
  isRetry: boolean;
  onCancel: () => void;
  onConfirm: (quiz: QuizSummary) => void;
}

export function QuizLaunchModal({
  quiz,
  isRetry,
  onCancel,
  onConfirm,
}: QuizLaunchModalProps) {
  const { locale, t } = useI18n();
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!quiz) return;
    cancelBtnRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel, quiz]);

  if (!quiz) return null;

  const difficultyMeta = (difficulty: QuestionDifficulty = "medium") => {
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

  const diff = difficultyMeta(quiz.difficulty);
  const quizCopy = translateQuizCopy(quiz, locale);
  const quizTopic = translateTopic(quiz.category, locale);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="launch-quiz-title"
      aria-describedby="launch-quiz-warning"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div className="animate-editorial-in surface-folio w-full max-w-lg overflow-hidden rounded-2xl border border-border-strong bg-white shadow-[0_28px_68px_-24px_rgba(23,23,23,0.4)]">
        <div className="h-1 w-full bg-forest" />

        <div className="p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase">
                  {isRetry ? t.student.launchRetry : t.student.launchTimed}
                </span>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${diff.classes}`}
                >
                  {diff.label}
                </span>
              </div>

              <h2
                id="launch-quiz-title"
                dir="auto"
                className="font-display mt-2.5 text-2xl leading-snug font-semibold text-ink [unicode-bidi:isolate] sm:text-[28px]"
              >
                {quizCopy.title}
              </h2>
              <p
                dir="auto"
                className="mt-1 text-sm font-medium text-ink-soft [unicode-bidi:isolate]"
              >
                {quizTopic}
              </p>
            </div>

            <button
              type="button"
              onClick={onCancel}
              aria-label={t.student.launchCloseAria}
              className="btn-press inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-white text-ink-soft transition-colors hover:border-border-strong hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          {/* Assessment metadata summary */}
          <dl className="mt-6 grid grid-cols-3 divide-x divide-border overflow-hidden rounded-xl border border-border bg-canvas rtl:divide-x-reverse">
            <div className="p-3.5 text-center sm:p-4">
              <dt className="flex items-center justify-center gap-1 text-[10px] font-semibold tracking-[0.1em] text-ink-soft uppercase">
                <HelpCircle size={11} aria-hidden="true" />
                {t.student.launchQuestions}
              </dt>
              <dd
                dir="ltr"
                className="tabular-num mt-1 inline-block font-mono text-sm font-semibold text-ink [unicode-bidi:isolate]"
              >
                {quiz.questionCount}
              </dd>
            </div>

            <div className="p-3.5 text-center sm:p-4">
              <dt className="flex items-center justify-center gap-1 text-[10px] font-semibold tracking-[0.1em] text-ink-soft uppercase">
                <Clock size={11} aria-hidden="true" />
                {t.student.launchTimeLimit}
              </dt>
              <dd className="tabular-num mt-1 inline-block font-mono text-sm font-semibold text-ink [unicode-bidi:isolate]">
                {formatDurationLocalized(quiz.durationSeconds, locale)}
              </dd>
            </div>

            <div className="p-3.5 text-center sm:p-4">
              <dt className="text-[10px] font-semibold tracking-[0.1em] text-ink-soft uppercase">
                {t.student.launchWeighted}
              </dt>
              <dd className="tabular-num mt-1 font-mono text-sm font-semibold text-forest">
                <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                  {quiz.totalPoints}
                </span>{" "}
                {t.common.pts}
              </dd>
            </div>
          </dl>

          {/* Calm server-enforced timer notice */}
          <div
            id="launch-quiz-warning"
            className="mt-5 flex items-start gap-3 rounded-xl border border-ochre-border bg-ochre-soft/80 px-4 py-3.5"
          >
            <ShieldAlert
              size={17}
              className="mt-0.5 shrink-0 text-ochre"
              aria-hidden="true"
            />
            <p className="text-xs leading-relaxed text-ink">
              {t.student.launchWarningBefore}{" "}
              <span className="font-semibold">{t.student.launchWarningBold}</span>{" "}
              {t.student.launchWarningAfter}
            </p>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-end">
            <button
              ref={cancelBtnRef}
              type="button"
              onClick={onCancel}
              className="btn-press inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-border-strong bg-white px-5 text-sm font-medium text-ink transition-colors hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2"
            >
              {t.common.cancel}
            </button>

            <button
              type="button"
              onClick={() => onConfirm(quiz)}
              className="btn-press cta-glide inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2"
            >
              <Lock size={14} aria-hidden="true" />
              {t.student.launchConfirm}
              <ArrowUpRight
                size={15}
                className="cta-arrow cta-arrow-ne"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
