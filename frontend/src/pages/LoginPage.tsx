import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { GraduationCap, KeyRound, Loader2, ShieldCheck, UserCheck } from "lucide-react";
import { ErrorBanner } from "../components/ErrorBanner";
import { useAuth } from "../context/AuthContext";
import { getApiBaseUrl, isMockModeEnabled } from "../lib/api";

const DEMO_ACCOUNTS = {
  teacher: {
    email: "prof.demo@quizarena.edu",
    password: "DemoTeacher2026!",
    label: "Compte Démo Enseignant",
  },
  student: {
    email: "etudiant.demo@quizarena.edu",
    password: "DemoStudent2026!",
    label: "Compte Démo Étudiant",
  },
};

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const fillDemo = (role: "teacher" | "student") => {
    setEmail(DEMO_ACCOUNTS[role].email);
    setPassword(DEMO_ACCOUNTS[role].password);
    setError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col items-center justify-center px-4 py-12">
      <div className="grid w-full gap-6 md:grid-cols-5">
        <div className="flex flex-col justify-between rounded-2xl bg-indigo-600 p-7 text-white shadow-sm md:col-span-2">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              <ShieldCheck className="h-3.5 w-3.5" />
              Projet 8 · GL 2026
            </span>
            <h1 className="mt-4 text-2xl font-bold leading-tight">
              Bienvenue sur QuizArena
            </h1>
            <p className="mt-3 text-sm text-indigo-100">
              Plateforme d&apos;évaluations chronométrées avec contrôle serveur
              anti-triche, import CSV/JSON tolérant aux erreurs et classement pondéré.
            </p>
          </div>
          <div className="mt-8 rounded-xl bg-indigo-700/60 p-3.5 text-xs text-indigo-100">
            <p className="font-semibold text-white">Statut API</p>
            <p className="mt-1 break-all">
              {isMockModeEnabled()
                ? "Mode Mock actif (aucun backend requis)"
                : `Live API : ${getApiBaseUrl()}`}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xs md:col-span-3">
          <h2 className="text-xl font-bold text-slate-900">Connexion</h2>
          <p className="mt-1 text-sm text-slate-500">
            Connectez-vous en tant qu&apos;enseignant ou étudiant, ou utilisez le
            remplissage rapide de démonstration.
          </p>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => fillDemo("teacher")}
              className="flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2.5 text-xs font-semibold text-indigo-800 transition hover:bg-indigo-100"
            >
              <GraduationCap className="h-4 w-4" />
              {DEMO_ACCOUNTS.teacher.label}
            </button>
            <button
              type="button"
              onClick={() => fillDemo("student")}
              className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              <UserCheck className="h-4 w-4" />
              {DEMO_ACCOUNTS.student.label}
            </button>
          </div>

          {Boolean(error) && (
            <div className="mt-4">
              <ErrorBanner error={error} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Adresse email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ex: etudiant.demo@quizarena.edu"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Mot de passe
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              Se connecter
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
