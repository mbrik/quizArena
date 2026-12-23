import { Link } from "react-router-dom";

export function Logo() {
  return (
    <Link to="/" aria-label="QuizArena home" className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden="true">
        <rect width="40" height="40" rx="9" fill="171717" />

        <circle cx="18" cy="18" r="9" stroke="#FFFFFF" strokeWidth="3.5" fill="none" />

        <path d="M22 23 L29 30" stroke="#E8B85C" strokeWidth="4" strokeLinecap="round" />
      </svg>

      <span className="text-2xl font-bold tracking-tight text-brand">
        QuizArena<span className="text-gold">.</span>
      </span>
    </Link>
  );
}
