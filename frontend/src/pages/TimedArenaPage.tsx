import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  Send,
  Trophy,
} from "lucide-react";
import { ErrorBanner } from "../components/ErrorBanner";
import { useAuth } from "../context/AuthContext";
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
  const { user } = useAuth();

  const [attempt, setAttempt] = useState<AttemptStartResponse | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [error, setError] = useState<unknown>(null);

  const serverClockOffsetRef = useRef<number>(0);
  const autoSubmittedRef = useRef<boolean>(false);

  const beginAttempt = useCallback(async () => {
    if (!quizId) return;
    setLoading(true);
    setError(null);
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
    try {
      const submissionResult = await api.submitAttempt(
        attempt.attemptId,
        { answers },
        user?.fullName || "Étudiant",
      );
      setResult(submissionResult);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }, [answers, attempt, result, submitting, user?.fullName]);

  // Countdown synchronized with server deadline (anti-tamper display)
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

  // Basic anti-cheat visibility monitor (UI warning only; enforcement lives server-side)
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

  if (loading) {
    return (
      <main className="mx-auto flex max-w-3xl flex-col items-center justify-center px-4 py-20">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        <p className="mt-3 text-sm font-medium text-slate-600">
          Initialisation de la tentative et synchronisation de l&apos;horloge serveur...
        </p>
      </main>
    );
  }

  if (error && !attempt) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <ErrorBanner error={error} onRetry={beginAttempt} />
      </main>
    );
  }

  if (result) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            Tentative enregistrée !
          </h1>
          <p className="mt-1 text-sm text-slate-500">{result.quizTitle}</p>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-indigo-50 p-4">
              <p className="text-xs font-semibold text-indigo-600">Score pondéré</p>
              <p className="mt-1 text-2xl font-bold text-indigo-900">
                {result.earnedPoints} / {result.maxPoints}
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-4">
              <p className="text-xs font-semibold text-emerald-600">Précision</p>
              <p className="mt-1 text-2xl font-bold text-emerald-900">
                {result.percentage}%
              </p>
            </div>
            <div className="rounded-xl bg-slate-100 p-4">
              <p className="text-xs font-semibold text-slate-600">Durée</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {result.durationSeconds}s
              </p>
            </div>
          </div>

          <p className="mt-4 text-xs text-slate-500">
            Bonnes réponses : {result.correctCount} / {result.totalQuestions} · Statut
            serveur : <span className="font-semibold">{result.status}</span>
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to={`/leaderboard?quizId=${encodeURIComponent(result.quizId)}`}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Trophy className="h-4 w-4" />
              Voir mon rang au Classement
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Retour aux évaluations
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!attempt) return null;

  const answeredCount = Object.keys(answers).length;
  const isUrgent = remainingSeconds <= 30;

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <div className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-xs backdrop-blur">
        <div>
          <h1 className="text-lg font-bold text-slate-900">{attempt.quizTitle}</h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
            <Lock className="h-3.5 w-3.5 text-emerald-600" />
            Échéance imposée par le serveur (
            {new Date(attempt.expiresAt).toLocaleTimeString()}) · Aucune clé de réponse
            exposée côté client
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-slate-600">
            {answeredCount}/{attempt.questions.length} répondues
          </span>
          <div
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-mono text-base font-bold ${
              isUrgent
                ? "animate-pulse bg-rose-100 text-rose-700"
                : "bg-indigo-50 text-indigo-700"
            }`}
          >
            <Clock className="h-4 w-4" />
            {formatClock(remainingSeconds)}
          </div>
        </div>
      </div>

      {tabSwitchCount > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          Changement d&apos;onglet détecté ({tabSwitchCount}×). Restez sur la fenêtre
          d&apos;évaluation jusqu&apos;à la soumission.
        </div>
      )}

      {Boolean(error) && <ErrorBanner error={error} />}

      <div className="space-y-5">
        {attempt.questions.map((question, idx) => (
          <section
            key={question.id}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-base font-semibold text-slate-900">
                <span className="me-2 text-indigo-600">Q{idx + 1}.</span>
                {question.prompt}
              </h2>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                <Award className="h-3.5 w-3.5" />
                {question.weight} pts
              </span>
            </div>

            {question.imageUrl && (
              <img
                src={question.imageUrl}
                alt={`Illustration question ${idx + 1}`}
                className="mt-4 max-h-56 rounded-xl border border-slate-200 object-contain"
              />
            )}

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {question.options.map((opt) => {
                const selected = answers[question.id] === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => ({ ...prev, [question.id]: opt.id }))
                    }
                    className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-start text-sm transition ${
                      selected
                        ? "border-indigo-600 bg-indigo-50 font-semibold text-indigo-900 ring-1 ring-indigo-600"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold uppercase ${
                        selected
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {opt.id}
                    </span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleSubmit()}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          Soumettre mes réponses
        </button>
      </div>
    </main>
  );
}
