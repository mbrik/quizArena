import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowUpRight, Award, Clock, Medal, Trophy, X } from "lucide-react";
import { ErrorBanner } from "../components/ErrorBanner";
import { TableSkeleton } from "../components/LoadingSkeleton";
import { AcademicMedallion, MedallionTier } from "../components/ui/AcademicMedallion";
import { EditorialBotanicalAccent } from "../components/ui/EditorialBotanicalAccent";
import { EmptyState } from "../components/ui/EmptyState";
import { PaperTiltCard } from "../components/ui/PaperTiltCard";
import { Reveal } from "../components/ui/Reveal";
import { SlidingTabs } from "../components/ui/SlidingTabs";
import { useAuth } from "../context/AuthContext";
import { useScrollParallax } from "../hooks/useScrollScrub";
import { api } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { LeaderboardEntry, QuizSummary } from "../types/quizarena";

type SortMode = "rank" | "speed";

function podiumMeta(rank: number): {
  tier: MedallionTier;
  sheen: "gold" | "pewter" | "bronze";
  emblem: string;
  label: string;
  honorsTitle: string;
  border: string;
  topRule: string;
  badge: string;
} {
  if (rank === 1) {
    return {
      tier: "gold",
      sheen: "gold",
      emblem: "1",
      label: "1st Place",
      honorsTitle: "First Honors · Antique Brass Seal",
      border: "border-forest-deep",
      topRule: "bg-gold",
      badge: "bg-ochre-soft text-ochre border-ochre-border",
    };
  }
  if (rank === 2) {
    return {
      tier: "silver",
      sheen: "pewter",
      emblem: "2",
      label: "2nd Place",
      honorsTitle: "Second Honors · Satin Pewter Seal",
      border: "border-pewter-border",
      topRule: "bg-pewter/75",
      badge: "bg-pewter-soft text-pewter border-pewter-border",
    };
  }
  return {
    tier: "bronze",
    sheen: "bronze",
    emblem: "3",
    label: "3rd Place",
    honorsTitle: "Third Honors · Copper-Bronze Seal",
    border: "border-bronze-border",
    topRule: "bg-bronze/75",
    badge: "bg-bronze-soft text-bronze border-bronze-border",
  };
}

export function LeaderboardPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedQuizId = searchParams.get("quizId") || "";

  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [quizzesReady, setQuizzesReady] = useState(false);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [sortMode, setSortMode] = useState<SortMode>("rank");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  // Museum Honors Plaque Inspect Modal
  const [inspectedEntry, setInspectedEntry] = useState<LeaderboardEntry | null>(null);
  const closeModalBtnRef = useRef<HTMLButtonElement | null>(null);
  const boardRequestIdRef = useRef(0);

  const podiumParallaxRef = useScrollParallax<HTMLElement>({
    amplitude: 10,
    smoothing: 0.12,
  });

  const activeQuizId = useMemo(() => {
    if (selectedQuizId && quizzes.some((q) => q.id === selectedQuizId)) {
      return selectedQuizId;
    }
    return quizzes[0]?.id || "";
  }, [quizzes, selectedQuizId]);

  const loadQuizzes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const quizList = await api.listQuizzes(false);
      setQuizzes(quizList);
      setQuizzesReady(true);
      if (quizList.length === 0) {
        setEntries([]);
        setLoading(false);
      }
    } catch (err) {
      setError(err);
      setLoading(false);
    }
  }, []);

  const loadBoard = useCallback(async (quizId: string) => {
    const requestId = ++boardRequestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const board = await api.getLeaderboard(quizId);
      if (requestId !== boardRequestIdRef.current) return;
      setEntries(board);
    } catch (err) {
      if (requestId !== boardRequestIdRef.current) return;
      setError(err);
    } finally {
      if (requestId === boardRequestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadQuizzes();
  }, [loadQuizzes]);

  useEffect(() => {
    if (!quizzesReady) return;
    if (activeQuizId && selectedQuizId !== activeQuizId) {
      setSearchParams({ quizId: activeQuizId }, { replace: true });
    } else if (!activeQuizId && selectedQuizId) {
      setSearchParams({}, { replace: true });
    }
  }, [quizzesReady, activeQuizId, selectedQuizId, setSearchParams]);

  useEffect(() => {
    if (!quizzesReady || !activeQuizId) return;
    void loadBoard(activeQuizId);
  }, [quizzesReady, activeQuizId, loadBoard]);

  useEffect(() => {
    setInspectedEntry(null);
  }, [activeQuizId]);

  useEffect(() => {
    if (!inspectedEntry) return;
    closeModalBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setInspectedEntry(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inspectedEntry]);

  const handleRetry = useCallback(() => {
    if (!quizzesReady || !activeQuizId) {
      void loadQuizzes();
    } else {
      void loadBoard(activeQuizId);
    }
  }, [quizzesReady, activeQuizId, loadBoard, loadQuizzes]);

  const handleQuizFilter = (quizId: string) => {
    if (quizId) setSearchParams({ quizId });
  };

  const displayedEntries = useMemo(() => {
    if (sortMode === "speed") {
      return [...entries].sort((a, b) => a.completionSeconds - b.completionSeconds);
    }
    return entries;
  }, [entries, sortMode]);

  const topThree = entries.slice(0, 3);
  const desktopOrderedPodium = useMemo(() => {
    if (topThree.length < 3) return topThree;
    return [topThree[1], topThree[0], topThree[2]];
  }, [topThree]);

  const isCurrentUser = (entry: LeaderboardEntry) =>
    Boolean(
      user &&
      (entry.studentId === user.id ||
        entry.studentName.toLowerCase() === user.fullName.toLowerCase()),
    );

  const inspectedMeta = inspectedEntry ? podiumMeta(inspectedEntry.rank) : null;

  return (
    <main className="mx-auto max-w-7xl space-y-12 px-5 py-12 sm:px-6 lg:px-10">
      {/* Editorial Header */}
      <header className="flex flex-col gap-6 border-b border-ink/12 pb-10 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase">
            {t.leaderboard.eyebrow}
          </p>
          <h1 className="font-display mt-3.5 text-4xl leading-[1.08] font-semibold tracking-tight text-ink sm:text-5xl lg:text-[54px]">
            {t.leaderboard.title}{" "}
            <span className="italic text-forest">{t.leaderboard.titleHighlight}</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft sm:text-base">
            {t.leaderboard.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <SlidingTabs<SortMode>
            items={[
              { id: "rank", label: t.leaderboard.sortRank },
              { id: "speed", label: t.leaderboard.sortFastest },
            ]}
            value={sortMode}
            onChange={setSortMode}
            ariaLabel={t.leaderboard.title}
            variant="segmented"
          />

          <label htmlFor="leaderboard-quiz-filter" className="sr-only">
            {t.leaderboard.colAssessment}
          </label>
          <select
            id="leaderboard-quiz-filter"
            value={activeQuizId}
            disabled={quizzes.length === 0}
            onChange={(e) => handleQuizFilter(e.target.value)}
            className="h-11 rounded-lg border border-border bg-white px-4 text-sm font-medium text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/10 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {quizzes.length === 0 ? (
              <option value="">{t.leaderboard.emptyTitle}</option>
            ) : (
              quizzes.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.title}
                </option>
              ))
            )}
          </select>
        </div>
      </header>

      {Boolean(error) && <ErrorBanner error={error} onRetry={handleRetry} />}

      {/* Flagship Asymmetric Honors Podium (Deep-Forest Champion Centerpiece) */}
      {!loading && topThree.length > 0 && (
        <section
          ref={podiumParallaxRef}
          aria-label="Top three performers"
          className="grid items-end gap-6 pt-3 md:grid-cols-3"
        >
          {desktopOrderedPodium.map((entry) => {
            const meta = podiumMeta(entry.rank);
            const mine = isCurrentUser(entry);
            const isChampion = entry.rank === 1;

            if (isChampion) {
              return (
                <div
                  key={`podium-${entry.studentId}-${entry.quizId}-${entry.rank}`}
                  className="order-first md:order-none md:-translate-y-4"
                >
                  <PaperTiltCard
                    sheenTone="gold"
                    maxTilt={3.2}
                    className={`surface-forest-editorial relative overflow-hidden rounded-2xl border border-forest-deep text-white shadow-[0_24px_56px_-28px_rgba(24,44,37,0.6)] ${
                      mine ? "ring-2 ring-gold" : ""
                    }`}
                  >
                    <div className="h-1 w-full bg-gold" />
                    <EditorialBotanicalAccent className="absolute -top-6 -right-8 h-52 w-52 text-white/85" />

                    <button
                      type="button"
                      onClick={() => setInspectedEntry(entry)}
                      aria-label={`Inspect 1st place honors plaque for ${entry.studentName}`}
                      className="group relative z-10 block w-full cursor-pointer p-7 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-2.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/15 px-3 py-0.5 text-[11px] font-semibold text-[#f4d799]">
                            <Trophy size={11} aria-hidden="true" />
                            {t.leaderboard.championLabel}
                          </span>
                          <h2 className="font-display text-2xl font-semibold text-white sm:text-[26px]">
                            <span dir="auto" className="[unicode-bidi:isolate]">
                              {entry.studentName}
                            </span>
                            {mine && (
                              <span className="ms-2 rounded-full bg-white/15 px-2 py-0.5 font-sans text-[11px] font-semibold text-white">
                                {t.leaderboard.youBadge}
                              </span>
                            )}
                          </h2>
                          <p className="line-clamp-1 text-xs text-white/75">
                            {entry.quizTitle}
                          </p>
                        </div>

                        <AcademicMedallion
                          tier="gold"
                          emblem="1"
                          size={72}
                          className="shrink-0"
                        />
                      </div>

                      <div className="mt-7 flex items-center justify-between border-t border-white/15 pt-4">
                        <div className="tabular-num font-mono">
                          <span className="text-xl font-semibold text-white">
                            {entry.weightedScore}
                          </span>
                          <span className="text-xs text-white/75">
                            /{entry.maxPoints} pts · {entry.accuracyPercent}% ·{" "}
                            {entry.completionSeconds}s
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#f4d799]">
                          {t.leaderboard.inspect}
                          <ArrowUpRight
                            size={13}
                            className="cta-arrow cta-arrow-ne"
                            aria-hidden="true"
                          />
                        </span>
                      </div>
                    </button>
                  </PaperTiltCard>
                </div>
              );
            }

            return (
              <div key={`podium-${entry.studentId}-${entry.quizId}-${entry.rank}`}>
                <PaperTiltCard
                  sheenTone={meta.sheen}
                  maxTilt={3}
                  className={`surface-folio overflow-hidden rounded-2xl border bg-white transition-colors hover:border-border-strong ${meta.border} ${
                    mine ? "ring-2 ring-forest/30" : ""
                  }`}
                >
                  <div className={`h-1 w-full ${meta.topRule}`} />
                  <button
                    type="button"
                    onClick={() => setInspectedEntry(entry)}
                    aria-label={`Inspect ${meta.label} plaque for ${entry.studentName}`}
                    className="group block w-full cursor-pointer p-6 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest/40"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                        >
                          <Medal size={11} aria-hidden="true" />
                          {meta.label}
                        </span>
                        <h2 className="font-display text-xl font-semibold text-ink sm:text-2xl">
                          {entry.studentName}
                          {mine && (
                            <span className="ms-2 rounded-full bg-sage px-2 py-0.5 font-sans text-[11px] font-semibold text-forest">
                              You
                            </span>
                          )}
                        </h2>
                        <p className="line-clamp-1 text-xs text-ink-soft">
                          {entry.quizTitle}
                        </p>
                      </div>

                      <AcademicMedallion
                        tier={meta.tier}
                        emblem={meta.emblem}
                        size={56}
                        className="shrink-0"
                      />
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
                      <div className="tabular-num font-mono">
                        <span className="text-lg font-semibold text-ink">
                          {entry.weightedScore}
                        </span>
                        <span className="text-xs text-ink-soft">
                          /{entry.maxPoints} pts · {entry.accuracyPercent}%
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-soft transition-colors group-hover:text-forest">
                        Inspect
                        <ArrowUpRight
                          size={13}
                          className="cta-arrow cta-arrow-ne"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </button>
                </PaperTiltCard>
              </div>
            );
          })}
        </section>
      )}

      {/* Single-Axis Hairline Ledger Table (Desktop) + Stacked Cards (Mobile) */}
      <Reveal delayMs={60}>
        {loading ? (
          <TableSkeleton rows={5} />
        ) : displayedEntries.length === 0 ? (
          <EmptyState
            icon={Trophy}
            eyebrow={t.leaderboard.emptyEyebrow}
            title={t.leaderboard.emptyTitle}
            description={t.leaderboard.emptyDesc}
          />
        ) : (
          <>
            <div className="surface-folio hidden overflow-clip rounded-2xl border border-border md:block">
              <table className="w-full border-collapse text-start text-sm">
                <thead>
                  <tr className="border-b border-border bg-canvas text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">
                    <th scope="col" className="px-6 py-4 text-start">
                      {t.leaderboard.colRank}
                    </th>
                    <th scope="col" className="px-6 py-4 text-start">
                      {t.leaderboard.colStudent}
                    </th>
                    <th scope="col" className="px-6 py-4 text-start">
                      {t.leaderboard.colAssessment}
                    </th>
                    <th scope="col" className="px-6 py-4 text-end">
                      {t.leaderboard.colScore}
                    </th>
                    <th scope="col" className="px-6 py-4 text-end">
                      {t.leaderboard.colAccuracy}
                    </th>
                    <th scope="col" className="px-6 py-4 text-end">
                      {t.leaderboard.colTime}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {displayedEntries.map((entry) => {
                    const mine = isCurrentUser(entry);
                    const meta = entry.rank <= 3 ? podiumMeta(entry.rank) : null;
                    const cellSticky = mine
                      ? "sticky bottom-0 z-10 bg-sage shadow-[inset_0_1px_0_0_rgba(52,85,74,0.22)]"
                      : "";

                    return (
                      <tr
                        key={`${entry.studentId}-${entry.quizId}-${entry.submittedAt}`}
                        className={`transition-colors ${
                          mine ? "bg-sage" : "hover:bg-canvas/75"
                        }`}
                      >
                        <td className={`px-6 py-4.5 ${cellSticky}`}>
                          {meta ? (
                            <span
                              className={`tabular-num inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold ${meta.badge}`}
                            >
                              <Medal size={12} aria-hidden="true" />#{entry.rank}
                            </span>
                          ) : (
                            <span className="tabular-num font-mono text-xs font-semibold text-ink-soft">
                              #{entry.rank}
                            </span>
                          )}
                        </td>
                        <td
                          className={`px-6 py-4.5 font-semibold text-ink ${cellSticky}`}
                        >
                          {entry.studentName}
                          {mine && (
                            <span className="ms-2 rounded-full bg-forest px-2 py-0.5 text-[10px] font-semibold text-white">
                              You
                            </span>
                          )}
                        </td>
                        <td className={`px-6 py-4.5 text-ink-soft ${cellSticky}`}>
                          {entry.quizTitle}
                        </td>
                        <td
                          className={`tabular-num px-6 py-4.5 text-end font-mono font-semibold text-ink ${cellSticky}`}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <Award
                              size={14}
                              className={entry.rank === 1 ? "text-gold" : "text-forest"}
                              aria-hidden="true"
                            />
                            {entry.weightedScore}/{entry.maxPoints}
                          </span>
                        </td>
                        <td
                          className={`tabular-num px-6 py-4.5 text-end font-mono ${cellSticky}`}
                        >
                          <div className="inline-flex items-center gap-2.5">
                            <div className="h-1.5 w-14 overflow-hidden rounded-full bg-paper-well">
                              <div
                                className="h-full rounded-full bg-forest"
                                style={{
                                  width: `${Math.min(100, entry.accuracyPercent)}%`,
                                }}
                              />
                            </div>
                            <span className="w-10 font-semibold text-forest">
                              {entry.accuracyPercent}%
                            </span>
                          </div>
                        </td>
                        <td
                          className={`tabular-num px-6 py-4.5 text-end font-mono text-xs text-ink-soft ${cellSticky}`}
                        >
                          <span className="inline-flex items-center gap-1">
                            <Clock size={13} aria-hidden="true" />
                            {entry.completionSeconds}s
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="space-y-3 md:hidden">
              {displayedEntries.map((entry) => {
                const mine = isCurrentUser(entry);
                return (
                  <article
                    key={`mob-${entry.studentId}-${entry.quizId}-${entry.submittedAt}`}
                    className={`rounded-xl border p-4 ${
                      mine ? "border-forest/30 bg-sage/60" : "border-border bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="tabular-num font-mono text-xs font-semibold text-ink-soft">
                          Rank #{entry.rank}
                        </span>
                        <p className="mt-0.5 truncate text-sm font-semibold text-ink">
                          {entry.studentName}
                          {mine && (
                            <span className="ms-1.5 rounded-full bg-forest px-2 py-0.5 text-[10px] font-semibold text-white">
                              You
                            </span>
                          )}
                        </p>
                        <p className="truncate text-xs text-ink-soft">
                          {entry.quizTitle}
                        </p>
                      </div>
                      <div className="tabular-num shrink-0 text-end font-mono">
                        <p className="text-sm font-semibold text-ink">
                          {entry.weightedScore}/{entry.maxPoints} pts
                        </p>
                        <p className="text-xs font-medium text-forest">
                          {entry.accuracyPercent}% · {entry.completionSeconds}s
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </Reveal>

      {/* Museum Honors Plaque Inspect Modal (Zero WebGL · Deep-Forest / Archival Stage) */}
      {inspectedEntry && inspectedMeta && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="plaque-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspectedEntry(null);
          }}
        >
          <PaperTiltCard
            sheenTone={inspectedMeta.sheen}
            maxTilt={3.8}
            className="animate-editorial-in w-full max-w-md overflow-hidden rounded-2xl border border-border-strong bg-white shadow-[0_28px_70px_-24px_rgba(23,23,23,0.4)]"
          >
            <div className={`h-1.5 w-full ${inspectedMeta.topRule}`} />
            <div className="p-7">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase">
                    {inspectedMeta.honorsTitle}
                  </p>
                  <h2
                    id="plaque-modal-title"
                    className="font-display mt-1.5 text-2xl font-semibold text-ink"
                  >
                    {inspectedEntry.studentName}
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-soft">
                    {inspectedEntry.quizTitle}
                  </p>
                </div>

                <button
                  ref={closeModalBtnRef}
                  type="button"
                  onClick={() => setInspectedEntry(null)}
                  aria-label="Close honors plaque inspection"
                  className="btn-press inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border bg-white text-ink-soft hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
                >
                  <X size={16} />
                </button>
              </div>

              <div
                className={`relative my-6 flex justify-center overflow-hidden rounded-xl border py-8 ${
                  inspectedEntry.rank === 1
                    ? "surface-forest-editorial border-forest-deep"
                    : "border-border bg-canvas"
                }`}
              >
                {inspectedEntry.rank === 1 && (
                  <EditorialBotanicalAccent className="absolute -top-6 -right-6 h-44 w-44 text-white/80" />
                )}
                <AcademicMedallion
                  tier={inspectedMeta.tier}
                  emblem={inspectedMeta.emblem}
                  size={124}
                  className="relative z-10"
                />
              </div>

              <div className="grid grid-cols-3 divide-x divide-border overflow-hidden rounded-lg border border-border bg-canvas text-center rtl:divide-x-reverse">
                <div className="p-3.5">
                  <p className="text-[10px] font-semibold tracking-[0.1em] text-ink-soft uppercase">
                    {t.leaderboard.plaqueScore}
                  </p>
                  <p
                    dir="ltr"
                    className="tabular-num mt-1 inline-block font-mono text-sm font-semibold text-ink [unicode-bidi:isolate]"
                  >
                    {inspectedEntry.weightedScore}/{inspectedEntry.maxPoints}
                  </p>
                </div>
                <div className="p-3.5">
                  <p className="text-[10px] font-semibold tracking-[0.1em] text-ink-soft uppercase">
                    {t.leaderboard.plaqueAccuracy}
                  </p>
                  <p
                    dir="ltr"
                    className="tabular-num mt-1 inline-block font-mono text-sm font-semibold text-forest [unicode-bidi:isolate]"
                  >
                    {inspectedEntry.accuracyPercent}%
                  </p>
                </div>
                <div className="p-3.5">
                  <p className="text-[10px] font-semibold tracking-[0.1em] text-ink-soft uppercase">
                    {t.leaderboard.plaqueTime}
                  </p>
                  <p
                    dir="ltr"
                    className="tabular-num mt-1 inline-block font-mono text-sm font-semibold text-ink [unicode-bidi:isolate]"
                  >
                    {inspectedEntry.completionSeconds}s
                  </p>
                </div>
              </div>

              <p className="tabular-num mt-4 text-center font-mono text-[11px] text-ink-soft">
                {t.leaderboard.recordedPrefix}{" "}
                <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                  {new Date(inspectedEntry.submittedAt).toLocaleString()}
                </span>
              </p>
            </div>
          </PaperTiltCard>
        </div>
      )}
    </main>
  );
}
