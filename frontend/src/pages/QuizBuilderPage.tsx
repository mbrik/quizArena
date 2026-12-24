import { ChangeEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  AlertOctagon,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  Clock,
  CloudDownload,
  Copy,
  Eye,
  FileSpreadsheet,
  Image as ImageIcon,
  Loader2,
  PenLine,
  Plus,
  Save,
  Send,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ErrorBanner } from "../components/ErrorBanner";
import { CardGridSkeleton } from "../components/LoadingSkeleton";
import { api } from "../lib/api";
import {
  AuthorQuestionInput,
  DirtyImportReport,
  QuestionDifficulty,
} from "../types/quizarena";

const SAMPLE_DIRTY_CSV = `prompt,optA,optB,optC,optD,correctIndex,weight,imageUrl
Which command lists active Docker containers?,docker ps,docker rm,docker login,docker init,0,2,
Bad,A,B,C,D,0,2,
Question with duplicate options?,HTTP,HTTP,TCP,UDP,0,2,
Question with invalid answer index?,Yes,No,Maybe,N/A,9,3,
Question with out-of-range weight?,FastAPI,Flask,Django,Tornado,0,99,
Question with forbidden local image path?,Option 1,Option 2,Option 3,Option 4,1,2,/uploads/local.png
Which managed service hosts our free PostgreSQL database?,Neon / Supabase,Local container disk,Redis only,FTP,0,3,https://res.cloudinary.com/demo/image/upload/sample.jpg`;

interface BuilderQuestion extends AuthorQuestionInput {
  localKey: string;
}

type RightPanelMode = "editor" | "csv" | "opentdb";

function createBlankQuestion(index: number): BuilderQuestion {
  return {
    localKey: `q-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    prompt: "",
    options: ["", "", "", ""],
    correctIndex: 0,
    weight: 2,
    difficulty: "medium",
    explanation: "",
    imageUrl: "",
  };
}

function validateQuestion(q: BuilderQuestion): string[] {
  const issues: string[] = [];
  if (q.prompt.trim().length < 5) {
    issues.push("Prompt must be at least 5 characters.");
  }
  const trimmedOptions = q.options.map((o) => o.trim());
  if (trimmedOptions.some((o) => o.length === 0)) {
    issues.push("All four answer options are required.");
  } else if (new Set(trimmedOptions.map((o) => o.toLowerCase())).size < 4) {
    issues.push("Answer options must be distinct.");
  }
  if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3) {
    issues.push("Select one correct answer option.");
  }
  if (!Number.isFinite(q.weight) || q.weight < 1 || q.weight > 20) {
    issues.push("Point weight must be between 1 and 20.");
  }
  const img = q.imageUrl?.trim();
  if (img) {
    try {
      const parsed = new URL(img);
      if (parsed.protocol !== "https:") {
        issues.push("Image URL must use HTTPS (e.g. Cloudinary).");
      }
    } catch {
      issues.push("Image URL is not a valid HTTPS link.");
    }
  }
  return issues;
}

export function QuizBuilderPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const navigate = useNavigate();
  const isEditMode = Boolean(quizId);

  // Loading existing quiz in edit mode
  const [initialLoading, setInitialLoading] = useState(isEditMode);

  // Quiz metadata
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Software Engineering");
  const [durationMinutes, setDurationMinutes] = useState(5);
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [isPublished, setIsPublished] = useState(false);
  const [showDetails, setShowDetails] = useState(true);

  // Questions list & selection
  const [questions, setQuestions] = useState<BuilderQuestion[]>(() => [
    createBlankQuestion(1),
  ]);
  const [activeKey, setActiveKey] = useState<string>("");
  const [previewStudent, setPreviewStudent] = useState(false);
  const [previewSelectedOption, setPreviewSelectedOption] = useState<number | null>(null);
  const [rightPanel, setRightPanel] = useState<RightPanelMode>("editor");

  // Dirty CSV / JSON import state
  const [importFormat, setImportFormat] = useState<"csv" | "json">("csv");
  const [rawImportText, setRawImportText] = useState("");
  const [importLoading, setImportLoading] = useState(false);
  const [importReport, setImportReport] = useState<DirtyImportReport | null>(null);

  // Open Trivia DB import state
  const [openTdbAmount, setOpenTdbAmount] = useState(3);
  const [openTdbDifficulty, setOpenTdbDifficulty] =
    useState<QuestionDifficulty>("medium");
  const [simulateDowntime, setSimulateDowntime] = useState(false);
  const [openTdbLoading, setOpenTdbLoading] = useState(false);

  // Save / validation / feedback state
  const [isDirty, setIsDirty] = useState(false);
  const [showValidation, setShowValidation] = useState(false);
  const [savingMode, setSavingMode] = useState<"draft" | "publish" | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Ensure an active question is always selected
  useEffect(() => {
    if (questions.length > 0 && !questions.some((q) => q.localKey === activeKey)) {
      setActiveKey(questions[0].localKey);
    }
  }, [activeKey, questions]);

  // Reset preview selection when switching questions
  useEffect(() => {
    setPreviewSelectedOption(null);
  }, [activeKey]);

  const loadExistingQuiz = useCallback(async () => {
    if (!quizId) return;
    setInitialLoading(true);
    setError(null);
    try {
      const [quiz, qs] = await Promise.all([
        api.getQuiz(quizId),
        api.getQuizQuestions(quizId),
      ]);
      setTitle(quiz.title);
      setDescription(quiz.description);
      setCategory(quiz.category);
      setDurationMinutes(Math.max(1, Math.round(quiz.durationSeconds / 60)));
      setCoverImageUrl(quiz.coverImageUrl ?? "");
      setIsPublished(quiz.isPublished);

      const hydrated: BuilderQuestion[] =
        qs.length > 0
          ? qs.map((item, idx) => ({
              ...item,
              localKey: item.id ?? `loaded-${idx}-${Date.now()}`,
              difficulty: item.difficulty ?? "medium",
              explanation: item.explanation ?? "",
              imageUrl: item.imageUrl ?? "",
            }))
          : [createBlankQuestion(1)];
      setQuestions(hydrated);
      setActiveKey(hydrated[0].localKey);
      setIsDirty(false);
    } catch (err) {
      setError(err);
    } finally {
      setInitialLoading(false);
    }
  }, [quizId]);

  useEffect(() => {
    if (quizId) {
      void loadExistingQuiz();
    }
  }, [loadExistingQuiz, quizId]);

  const activeIndex = useMemo(
    () =>
      Math.max(
        0,
        questions.findIndex((q) => q.localKey === activeKey),
      ),
    [activeKey, questions],
  );
  const activeQuestion = questions[activeIndex] ?? null;

  const questionIssuesMap = useMemo(() => {
    const map = new Map<string, string[]>();
    questions.forEach((q) => map.set(q.localKey, validateQuestion(q)));
    return map;
  }, [questions]);

  const totalPoints = useMemo(
    () => questions.reduce((acc, q) => acc + (Number(q.weight) || 0), 0),
    [questions],
  );

  const updateActiveQuestion = (patch: Partial<BuilderQuestion>) => {
    if (!activeQuestion) return;
    setIsDirty(true);
    setQuestions((prev) =>
      prev.map((q) => (q.localKey === activeQuestion.localKey ? { ...q, ...patch } : q)),
    );
  };

  const updateOption = (optionIdx: number, value: string) => {
    if (!activeQuestion) return;
    const nextOptions = [...activeQuestion.options] as [string, string, string, string];
    nextOptions[optionIdx] = value;
    updateActiveQuestion({ options: nextOptions });
  };

  const handleAddQuestion = () => {
    const created = createBlankQuestion(questions.length + 1);
    setQuestions((prev) => [...prev, created]);
    setActiveKey(created.localKey);
    setRightPanel("editor");
    setPreviewStudent(false);
    setIsDirty(true);
  };

  const handleDuplicateQuestion = (idx: number) => {
    const source = questions[idx];
    if (!source) return;
    const copy: BuilderQuestion = {
      ...source,
      id: undefined,
      localKey: `dup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      options: [...source.options] as [string, string, string, string],
    };
    setQuestions((prev) => [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)]);
    setActiveKey(copy.localKey);
    setRightPanel("editor");
    setIsDirty(true);
  };

  const handleMoveQuestion = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setIsDirty(true);
  };

  const handleDeleteQuestion = (idx: number) => {
    if (questions.length <= 1) {
      const blank = createBlankQuestion(1);
      setQuestions([blank]);
      setActiveKey(blank.localKey);
      setIsDirty(true);
      return;
    }
    const targetKey = questions[idx].localKey;
    const nextList = questions.filter((_, i) => i !== idx);
    setQuestions(nextList);
    if (activeKey === targetKey) {
      const fallback = nextList[Math.min(idx, nextList.length - 1)];
      setActiveKey(fallback.localKey);
    }
    setIsDirty(true);
  };

  const appendImportedQuestions = (imported: AuthorQuestionInput[]) => {
    if (imported.length === 0) return;
    const wrapped: BuilderQuestion[] = imported.map((q, idx) => ({
      ...q,
      localKey: `imp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      difficulty: q.difficulty ?? "medium",
      explanation: q.explanation ?? "",
      imageUrl: q.imageUrl ?? "",
    }));
    // Replace a single untouched blank placeholder if present
    setQuestions((prev) => {
      const isSingleBlank =
        prev.length === 1 &&
        !prev[0].prompt.trim() &&
        prev[0].options.every((o) => !o.trim());
      return isSingleBlank ? wrapped : [...prev, ...wrapped];
    });
    setActiveKey(wrapped[0].localKey);
    setIsDirty(true);
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawImportText(text);
    setImportFormat(file.name.toLowerCase().endsWith(".json") ? "json" : "csv");
  };

  const runDirtyImport = async () => {
    setImportLoading(true);
    setError(null);
    setNotice(null);
    try {
      const report = await api.importDirtyDataset(rawImportText, importFormat);
      setImportReport(report);
      appendImportedQuestions(report.importedQuestions);
      setNotice(
        `Import complete: ${report.importedCount} valid question(s) added, ${report.rejectedCount} row(s) rejected.`,
      );
    } catch (err) {
      setError(err);
    } finally {
      setImportLoading(false);
    }
  };

  const runOpenTdbImport = async () => {
    setOpenTdbLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.importFromOpenTdb({
        amount: openTdbAmount,
        difficulty: openTdbDifficulty,
        simulateDowntime,
      });
      appendImportedQuestions(res.questions);
      setNotice(
        `Imported ${res.importedCount} question(s) from Open Trivia DB (${res.source}).`,
      );
      setRightPanel("editor");
    } catch (err) {
      setError(err);
    } finally {
      setOpenTdbLoading(false);
    }
  };

  const handleSave = async (publish: boolean) => {
    setShowValidation(true);
    setError(null);
    setNotice(null);

    if (!title.trim()) {
      setError(new Error("Enter a quiz title before saving."));
      return;
    }

    if (coverImageUrl.trim()) {
      try {
        const parsed = new URL(coverImageUrl.trim());
        if (parsed.protocol !== "https:") {
          setError(new Error("Cover image URL must use HTTPS (e.g. Cloudinary)."));
          return;
        }
      } catch {
        setError(new Error("Cover image URL is invalid."));
        return;
      }
    }

    const sanitizedQuestions: AuthorQuestionInput[] = questions
      .filter((q) => q.prompt.trim() || q.options.some((o) => o.trim()))
      .map((q) => ({
        ...(q.id ? { id: q.id } : {}),
        prompt: q.prompt.trim(),
        options: [
          q.options[0].trim(),
          q.options[1].trim(),
          q.options[2].trim(),
          q.options[3].trim(),
        ],
        correctIndex: q.correctIndex,
        weight: Math.min(20, Math.max(1, Number(q.weight) || 1)),
        difficulty: q.difficulty ?? "medium",
        ...(q.explanation?.trim() ? { explanation: q.explanation.trim() } : {}),
        ...(q.imageUrl?.trim() ? { imageUrl: q.imageUrl.trim() } : {}),
      }));

    if (publish) {
      if (sanitizedQuestions.length === 0) {
        setError(new Error("Add at least one complete question before publishing."));
        return;
      }
      const firstInvalid = questions.find((q) => validateQuestion(q).length > 0);
      if (firstInvalid) {
        setActiveKey(firstInvalid.localKey);
        setRightPanel("editor");
        setPreviewStudent(false);
        setError(
          new Error(
            "Please fix the highlighted validation issues on the selected question before publishing.",
          ),
        );
        return;
      }
    }

    setSavingMode(publish ? "publish" : "draft");
    try {
      const payload = {
        title: title.trim(),
        description:
          description.trim() || "Timed academic assessment authored in QuizArena.",
        category: category.trim() || "General",
        durationSeconds: Math.max(30, Math.round(durationMinutes * 60)),
        isPublished: publish,
        coverImageUrl: coverImageUrl.trim() || undefined,
        questions: sanitizedQuestions,
      };

      if (isEditMode && quizId) {
        await api.updateQuiz(quizId, payload);
        setIsPublished(publish);
        setIsDirty(false);
        setNotice(
          publish ? "Quiz updated and published to students." : "Draft changes saved.",
        );
      } else {
        const created = await api.createQuiz(payload);
        setIsPublished(publish);
        setIsDirty(false);
        if (publish) {
          navigate("/dashboard");
          return;
        }
        navigate(`/builder/${created.id}`, { replace: true });
        setNotice("Draft created and saved.");
      }
    } catch (err) {
      setError(err);
    } finally {
      setSavingMode(null);
    }
  };

  if (initialLoading) {
    return (
      <main className="mx-auto max-w-7xl px-5 py-10 sm:px-6 lg:px-10">
        <CardGridSkeleton count={2} />
      </main>
    );
  }

  const activeIssues = activeQuestion
    ? (questionIssuesMap.get(activeQuestion.localKey) ?? [])
    : [];

  return (
    <div className="pb-16">
      {/* Sticky Top Metadata & Publish Bar */}
      <div className="sticky top-[73px] z-30 border-b border-border bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-6 lg:px-10">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              to="/dashboard"
              aria-label="Back to teacher dashboard"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-white text-muted transition-colors hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35"
            >
              <ArrowLeft size={16} aria-hidden="true" />
            </Link>

            <div className="min-w-0 flex-1">
              <label htmlFor="builder-quiz-title" className="sr-only">
                Quiz title
              </label>
              <input
                id="builder-quiz-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setIsDirty(true);
                }}
                placeholder="Untitled assessment…"
                className="font-display w-full truncate border-0 bg-transparent text-lg font-semibold text-ink outline-none placeholder:text-gray-400 focus:underline sm:text-xl"
              />
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    isPublished ? "bg-sage text-forest" : "bg-ochre-soft text-ochre"
                  }`}
                >
                  {isPublished ? "Published" : "Draft"}
                </span>
                <span className="tabular-num font-mono">
                  {questions.length} {questions.length === 1 ? "question" : "questions"} ·{" "}
                  {totalPoints} pts · {durationMinutes} min
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                    isDirty ? "text-ochre" : "text-forest"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isDirty ? "bg-gold" : "bg-forest"
                    }`}
                  />
                  {isDirty ? "Unsaved changes" : "All changes saved"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDetails((prev) => !prev)}
              aria-expanded={showDetails}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35"
            >
              <SlidersHorizontal size={14} aria-hidden="true" />
              Settings
            </button>

            <button
              type="button"
              disabled={savingMode !== null}
              onClick={() => void handleSave(false)}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-white px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-surface disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35"
            >
              {savingMode === "draft" ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Save size={14} aria-hidden="true" />
              )}
              Save draft
            </button>

            <button
              type="button"
              disabled={savingMode !== null}
              onClick={() => void handleSave(true)}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35"
            >
              {savingMode === "publish" ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Send size={13} aria-hidden="true" />
              )}
              {isPublished ? "Update quiz" : "Publish quiz"}
            </button>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-7xl space-y-6 px-5 pt-7 sm:px-6 lg:px-10">
        {Boolean(error) && <ErrorBanner error={error} />}

        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="animate-editorial-in flex items-center justify-between gap-3 rounded-xl border border-forest/20 bg-sage px-4 py-3 text-sm text-forest"
          >
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircle2 size={16} aria-hidden="true" />
              {notice}
            </span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss message"
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-forest/80 hover:bg-forest/10"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Collapsible Quiz Settings Card */}
        {showDetails && (
          <section
            aria-label="Assessment settings"
            className="rounded-xl border border-border bg-white p-6"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold tracking-widest text-muted uppercase">
                Assessment Details
              </h2>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted">Visibility:</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isPublished}
                  onClick={() => {
                    setIsPublished((prev) => !prev);
                    setIsDirty(true);
                  }}
                  className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
                    isPublished
                      ? "border-forest/20 bg-sage text-forest"
                      : "border-ochre-border bg-ochre-soft text-ochre"
                  }`}
                >
                  {isPublished ? "Published to students" : "Draft only"}
                </button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-12">
              <div className="md:col-span-5">
                <label
                  htmlFor="quiz-category"
                  className="mb-1.5 block text-xs font-medium text-ink"
                >
                  Topic / Category
                </label>
                <input
                  id="quiz-category"
                  type="text"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="e.g. Software Engineering, Databases"
                  className="h-11 w-full rounded-lg border border-border bg-white px-3.5 text-sm text-ink outline-none placeholder:text-gray-400 focus:border-brand focus:ring-2 focus:ring-brand/10"
                />
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="quiz-duration"
                  className="mb-1.5 block text-xs font-medium text-ink"
                >
                  Time limit (minutes)
                </label>
                <input
                  id="quiz-duration"
                  type="number"
                  min={1}
                  max={180}
                  value={durationMinutes}
                  onChange={(e) => {
                    setDurationMinutes(Math.max(1, Number(e.target.value) || 1));
                    setIsDirty(true);
                  }}
                  className="tabular-num h-11 w-full rounded-lg border border-border bg-white px-3.5 font-mono text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/10"
                />
              </div>

              <div className="md:col-span-4">
                <label
                  htmlFor="quiz-cover"
                  className="mb-1.5 block text-xs font-medium text-ink"
                >
                  Cover image URL (optional HTTPS)
                </label>
                <input
                  id="quiz-cover"
                  type="url"
                  value={coverImageUrl}
                  onChange={(e) => {
                    setCoverImageUrl(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="https://res.cloudinary.com/..."
                  className="h-11 w-full rounded-lg border border-border bg-white px-3.5 text-sm text-ink outline-none placeholder:text-gray-400 focus:border-brand focus:ring-2 focus:ring-brand/10"
                />
              </div>

              <div className="md:col-span-12">
                <label
                  htmlFor="quiz-description"
                  className="mb-1.5 block text-xs font-medium text-ink"
                >
                  Short instructions / description
                </label>
                <textarea
                  id="quiz-description"
                  rows={2}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="Outline the scope, weighting, or exam expectations for students…"
                  className="w-full rounded-lg border border-border bg-white px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-gray-400 focus:border-brand focus:ring-2 focus:ring-brand/10"
                />
              </div>
            </div>
          </section>
        )}

        {/* Split Authoring Workspace */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Rail: Question Navigator + Import Triggers */}
          <aside className="space-y-5 lg:col-span-4">
            <div className="rounded-xl border border-border bg-white p-4">
              <div className="mb-3 flex items-center justify-between gap-2 px-1">
                <div>
                  <h2 className="text-xs font-semibold tracking-widest text-muted uppercase">
                    Questions
                  </h2>
                  <p className="tabular-num mt-0.5 font-mono text-xs text-muted">
                    {questions.length} item{questions.length === 1 ? "" : "s"} ·{" "}
                    {totalPoints} pts
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddQuestion}
                  className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-3 text-xs font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/35"
                >
                  <Plus size={14} aria-hidden="true" />
                  Add question
                </button>
              </div>

              <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                {questions.map((q, idx) => {
                  const selected =
                    rightPanel === "editor" && q.localKey === activeQuestion?.localKey;
                  const issues = questionIssuesMap.get(q.localKey) ?? [];
                  const hasError = showValidation && issues.length > 0;

                  return (
                    <div
                      key={q.localKey}
                      className={`rounded-lg border p-3 transition-colors ${
                        selected
                          ? "border-forest bg-sage/55"
                          : hasError
                            ? "border-terracotta-border bg-terracotta-soft/40"
                            : "border-border bg-white hover:border-ink/25"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveKey(q.localKey);
                          setRightPanel("editor");
                        }}
                        className="w-full cursor-pointer text-start focus-visible:outline-none"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="tabular-num font-mono text-[11px] font-semibold text-muted">
                            Q{idx + 1} · {q.weight} pts
                          </span>
                          {hasError ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-terracotta">
                              <AlertCircle size={12} aria-hidden="true" />
                              Needs fix
                            </span>
                          ) : issues.length === 0 ? (
                            <CheckCircle2
                              size={13}
                              className="text-forest"
                              aria-label="Valid question"
                            />
                          ) : null}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs font-medium text-ink">
                          {q.prompt.trim() || "Untitled question…"}
                        </p>
                      </button>

                      <div className="mt-2.5 flex items-center justify-end gap-1 border-t border-border/70 pt-2">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveQuestion(idx, -1)}
                          aria-label={`Move question ${idx + 1} up`}
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === questions.length - 1}
                          onClick={() => handleMoveQuestion(idx, 1)}
                          aria-label={`Move question ${idx + 1} down`}
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicateQuestion(idx)}
                          aria-label={`Duplicate question ${idx + 1}`}
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-surface hover:text-ink"
                        >
                          <Copy size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(idx)}
                          aria-label={`Delete question ${idx + 1}`}
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-terracotta-soft hover:text-terracotta"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bulk Import Tools */}
            <div className="rounded-xl border border-border bg-white p-4">
              <h2 className="px-1 text-xs font-semibold tracking-widest text-muted uppercase">
                Import Question Banks
              </h2>
              <p className="mt-1 px-1 text-xs leading-relaxed text-muted">
                Bulk-validate dirty CSV/JSON datasets or fetch questions via Open Trivia
                DB.
              </p>

              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  onClick={() =>
                    setRightPanel((prev) => (prev === "csv" ? "editor" : "csv"))
                  }
                  className={`flex min-h-11 w-full cursor-pointer items-center justify-between rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                    rightPanel === "csv"
                      ? "border-forest bg-sage text-forest"
                      : "border-border bg-white text-ink hover:bg-surface"
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <FileSpreadsheet size={15} aria-hidden="true" />
                    Dirty CSV / JSON Importer
                  </span>
                  <Upload size={13} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setRightPanel((prev) => (prev === "opentdb" ? "editor" : "opentdb"))
                  }
                  className={`flex min-h-11 w-full cursor-pointer items-center justify-between rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                    rightPanel === "opentdb"
                      ? "border-forest bg-sage text-forest"
                      : "border-border bg-white text-ink hover:bg-surface"
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <CloudDownload size={15} aria-hidden="true" />
                    Open Trivia DB Sync
                  </span>
                  <Plus size={13} aria-hidden="true" />
                </button>
              </div>
            </div>
          </aside>

          {/* Center / Right Paper-Card Workspace */}
          <section className="lg:col-span-8">
            {rightPanel === "csv" ? (
              /* Dirty CSV / JSON Import Panel */
              <div className="animate-editorial-in rounded-xl border border-border bg-white p-6 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-5">
                  <div>
                    <p className="text-xs font-semibold tracking-widest text-muted uppercase">
                      Fault-Tolerant Importer
                    </p>
                    <h2 className="font-display mt-1.5 text-2xl font-semibold text-ink">
                      Import CSV or JSON <span className="italic text-forest">bank.</span>
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      Valid rows are appended directly to your question list; malformed
                      rows are isolated in the rejected-rows report.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRightPanel("editor")}
                    className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-medium text-ink hover:bg-surface"
                  >
                    Back to editor
                  </button>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      aria-label="Import format"
                      value={importFormat}
                      onChange={(e) => setImportFormat(e.target.value as "csv" | "json")}
                      className="h-10 rounded-lg border border-border bg-white px-3 text-xs font-semibold text-ink outline-none focus:border-brand"
                    >
                      <option value="csv">CSV format</option>
                      <option value="json">JSON array</option>
                    </select>

                    <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-canvas px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-surface">
                      <Upload size={14} aria-hidden="true" />
                      Choose file
                      <input
                        type="file"
                        accept=".csv,.json,text/csv,application/json"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setImportFormat("csv");
                      setRawImportText(SAMPLE_DIRTY_CSV);
                    }}
                    className="cursor-pointer text-xs font-semibold text-forest hover:underline"
                  >
                    Load sample &ldquo;dirty&rdquo; CSV
                  </button>
                </div>

                <textarea
                  rows={8}
                  value={rawImportText}
                  onChange={(e) => setRawImportText(e.target.value)}
                  placeholder="Paste CSV rows (prompt,optA,optB,optC,optD,correctIndex,weight,imageUrl) or a JSON array…"
                  className="mt-4 w-full rounded-lg border border-border bg-canvas p-3.5 font-mono text-xs text-ink outline-none focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/10"
                />

                <div className="mt-4 flex items-center justify-between gap-3">
                  <p className="text-xs text-muted">
                    Images must be external HTTPS URLs (no local server disk paths).
                  </p>
                  <button
                    type="button"
                    disabled={importLoading || !rawImportText.trim()}
                    onClick={() => void runDirtyImport()}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-brand px-4 text-xs font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-50"
                  >
                    {importLoading ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Upload size={14} aria-hidden="true" />
                    )}
                    Validate &amp; import rows
                  </button>
                </div>

                {importReport && (
                  <div className="mt-6 space-y-4 rounded-xl border border-border bg-canvas p-5">
                    <div className="tabular-num flex flex-wrap items-center gap-5 font-mono text-xs font-semibold">
                      <span className="text-ink">Analyzed: {importReport.totalRows}</span>
                      <span className="text-forest">
                        Imported: {importReport.importedCount}
                      </span>
                      <span className="text-terracotta">
                        Rejected: {importReport.rejectedCount}
                      </span>
                    </div>

                    {importReport.rejectedRows.length > 0 && (
                      <div className="space-y-2.5">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-terracotta">
                          <AlertOctagon size={14} aria-hidden="true" />
                          Rejected rows report
                        </p>
                        <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                          {importReport.rejectedRows.map((row) => (
                            <div
                              key={row.rowNumber}
                              className="rounded-lg border border-terracotta-border bg-white p-3 text-xs"
                            >
                              <p className="font-semibold text-terracotta">
                                Row #{row.rowNumber}
                              </p>
                              <p className="mt-0.5 truncate font-mono text-[11px] text-muted">
                                {row.rawPreview}
                              </p>
                              <ul className="mt-1.5 list-disc space-y-0.5 ps-4 text-ink">
                                {row.reasons.map((reason, rIdx) => (
                                  <li key={rIdx}>{reason}</li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : rightPanel === "opentdb" ? (
              /* Open Trivia DB Import Panel */
              <div className="animate-editorial-in rounded-xl border border-border bg-white p-6 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-5">
                  <div>
                    <p className="text-xs font-semibold tracking-widest text-muted uppercase">
                      External API Integration
                    </p>
                    <h2 className="font-display mt-1.5 text-2xl font-semibold text-ink">
                      Open Trivia DB <span className="italic text-forest">sync.</span>
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      Requests proxy through the backend with caching and an 8-second
                      timeout so external outages never freeze your workspace.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRightPanel("editor")}
                    className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-medium text-ink hover:bg-surface"
                  >
                    Back to editor
                  </button>
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="opentdb-amount"
                      className="mb-1.5 block text-xs font-medium text-ink"
                    >
                      Number of questions (1–10)
                    </label>
                    <input
                      id="opentdb-amount"
                      type="number"
                      min={1}
                      max={10}
                      value={openTdbAmount}
                      onChange={(e) =>
                        setOpenTdbAmount(
                          Math.min(10, Math.max(1, Number(e.target.value) || 1)),
                        )
                      }
                      className="tabular-num h-11 w-full rounded-lg border border-border bg-white px-3.5 font-mono text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/10"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="opentdb-difficulty"
                      className="mb-1.5 block text-xs font-medium text-ink"
                    >
                      Difficulty
                    </label>
                    <select
                      id="opentdb-difficulty"
                      value={openTdbDifficulty}
                      onChange={(e) =>
                        setOpenTdbDifficulty(e.target.value as QuestionDifficulty)
                      }
                      className="h-11 w-full rounded-lg border border-border bg-white px-3.5 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/10"
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                </div>

                <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={simulateDowntime}
                    onChange={(e) => setSimulateDowntime(e.target.checked)}
                    className="h-4 w-4 rounded border-border accent-brand"
                  />
                  Simulate OpenTDB downtime / timeout (UI resilience test in Mock mode)
                </label>

                <button
                  type="button"
                  disabled={openTdbLoading}
                  onClick={() => void runOpenTdbImport()}
                  className="mt-6 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-50"
                >
                  {openTdbLoading ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <CloudDownload size={15} aria-hidden="true" />
                  )}
                  Fetch &amp; append questions
                </button>
              </div>
            ) : activeQuestion ? (
              /* Calm Paper-Card Question Editor + Preview as Student */
              <div className="rounded-xl border border-border bg-white p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
                  <div className="flex items-center gap-3">
                    <span className="tabular-num rounded-full bg-surface px-3 py-1 font-mono text-xs font-semibold text-ink">
                      Question {activeIndex + 1} of {questions.length}
                    </span>
                    <span className="tabular-num font-mono text-xs text-muted">
                      {activeQuestion.weight} pts
                    </span>
                  </div>

                  {/* Editor / Preview as student toggle */}
                  <div
                    role="group"
                    aria-label="Editor view mode"
                    className="inline-flex rounded-lg border border-border bg-canvas p-1"
                  >
                    <button
                      type="button"
                      aria-pressed={!previewStudent}
                      onClick={() => setPreviewStudent(false)}
                      className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                        !previewStudent
                          ? "bg-white text-ink shadow-2xs"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      <PenLine size={13} aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      aria-pressed={previewStudent}
                      onClick={() => setPreviewStudent(true)}
                      className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                        previewStudent
                          ? "bg-white text-forest shadow-2xs"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      <Eye size={13} aria-hidden="true" />
                      Preview as student
                    </button>
                  </div>
                </div>

                {previewStudent ? (
                  /* Realistic Calm Student Arena Preview */
                  <div className="animate-editorial-in mt-6 space-y-6">
                    <div className="rounded-xl border border-border bg-canvas p-6 sm:p-8">
                      <div className="mb-5 flex items-center justify-between gap-2 border-b border-border pb-3">
                        <span className="text-xs font-medium text-muted">
                          {title.trim() || "Untitled assessment"}
                        </span>
                        <span className="tabular-num inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-forest">
                          <Clock size={13} aria-hidden="true" />
                          {String(durationMinutes).padStart(2, "0")}:00
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                        <span className="tabular-num font-mono">
                          Question {activeIndex + 1} of {questions.length}
                        </span>
                        <span className="rounded-full bg-sage px-2.5 py-0.5 font-mono text-[11px] font-medium text-forest">
                          {activeQuestion.weight} pts
                        </span>
                      </div>

                      <h3 className="font-display mt-4 text-2xl font-semibold leading-snug text-ink sm:text-[26px]">
                        {activeQuestion.prompt.trim() ||
                          "Your question prompt will appear here in Playfair Display…"}
                      </h3>

                      {activeQuestion.imageUrl?.trim() && (
                        <img
                          src={activeQuestion.imageUrl.trim()}
                          alt="Question illustration preview"
                          className="mt-5 max-h-60 rounded-lg border border-border object-contain"
                        />
                      )}

                      <div className="mt-6 space-y-2.5">
                        {activeQuestion.options.map((opt, optIdx) => {
                          const letter = String.fromCharCode(65 + optIdx);
                          const isPicked = previewSelectedOption === optIdx;
                          return (
                            <button
                              key={optIdx}
                              type="button"
                              onClick={() => setPreviewSelectedOption(optIdx)}
                              className={`flex min-h-12 w-full cursor-pointer items-center gap-3.5 rounded-lg border px-4 py-3 text-start text-sm transition-colors ${
                                isPicked
                                  ? "border-forest bg-sage/60 text-ink"
                                  : "border-border bg-white text-ink hover:border-ink/30"
                              }`}
                            >
                              <span
                                className={`tabular-num flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold ${
                                  isPicked
                                    ? "border-forest bg-forest text-white"
                                    : "border-border bg-canvas text-muted"
                                }`}
                              >
                                {letter}
                              </span>
                              <span className="leading-snug">
                                {opt.trim() || `Option ${letter} (empty)`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded-xl border border-forest/15 bg-sage/45 px-5 py-4 text-xs text-forest">
                      <p className="font-semibold">
                        Instructor key (hidden from students during exam): Option{" "}
                        {String.fromCharCode(65 + activeQuestion.correctIndex)}
                      </p>
                      {activeQuestion.explanation?.trim() && (
                        <p className="mt-1 leading-relaxed text-forest/90">
                          Explanation shown after submission: {activeQuestion.explanation}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  /* Structured Question Editor Form */
                  <div className="mt-6 space-y-6">
                    {showValidation && activeIssues.length > 0 && (
                      <div
                        role="alert"
                        className="rounded-lg border border-terracotta-border bg-terracotta-soft px-4 py-3 text-xs text-terracotta"
                      >
                        <p className="font-semibold">Please resolve before publishing:</p>
                        <ul className="mt-1 list-disc space-y-0.5 ps-4">
                          {activeIssues.map((issue, idx) => (
                            <li key={idx}>{issue}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Prompt */}
                    <div>
                      <label
                        htmlFor="question-prompt"
                        className="mb-1.5 block text-xs font-semibold text-ink"
                      >
                        Question prompt
                      </label>
                      <textarea
                        id="question-prompt"
                        rows={3}
                        value={activeQuestion.prompt}
                        aria-invalid={
                          showValidation && activeQuestion.prompt.trim().length < 5
                        }
                        onChange={(e) => updateActiveQuestion({ prompt: e.target.value })}
                        placeholder="Write a clear, unambiguous academic question…"
                        className="w-full rounded-lg border border-border bg-white px-4 py-3 text-sm leading-relaxed text-ink outline-none placeholder:text-gray-400 focus:border-brand focus:ring-2 focus:ring-brand/10"
                      />
                    </div>

                    {/* Answer Options with Forest-Green Correct Toggle */}
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ink">
                          Answer options
                        </span>
                        <span className="text-xs text-muted">
                          Click the check circle to mark the single correct answer
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {activeQuestion.options.map((opt, optIdx) => {
                          const letter = String.fromCharCode(65 + optIdx);
                          const isCorrect = activeQuestion.correctIndex === optIdx;

                          return (
                            <div
                              key={optIdx}
                              className={`flex items-center gap-2.5 rounded-lg border p-2 transition-colors ${
                                isCorrect
                                  ? "border-forest/40 bg-sage/40"
                                  : "border-border bg-white"
                              }`}
                            >
                              <button
                                type="button"
                                aria-pressed={isCorrect}
                                aria-label={`Mark option ${letter} as correct answer`}
                                onClick={() =>
                                  updateActiveQuestion({ correctIndex: optIdx })
                                }
                                className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 ${
                                  isCorrect
                                    ? "border-forest bg-forest text-white"
                                    : "border-border bg-canvas text-muted hover:border-forest/50 hover:text-forest"
                                }`}
                              >
                                {isCorrect ? (
                                  <Check size={15} strokeWidth={2.5} />
                                ) : (
                                  <span className="font-mono text-xs font-semibold">
                                    {letter}
                                  </span>
                                )}
                              </button>

                              <label
                                htmlFor={`option-input-${optIdx}`}
                                className="sr-only"
                              >
                                Option {letter}
                              </label>
                              <input
                                id={`option-input-${optIdx}`}
                                type="text"
                                value={opt}
                                onChange={(e) => updateOption(optIdx, e.target.value)}
                                placeholder={`Option ${letter}…`}
                                className="h-9 flex-1 border-0 bg-transparent px-1.5 text-sm text-ink outline-none placeholder:text-gray-400"
                              />

                              {isCorrect && (
                                <span className="hidden rounded-full bg-forest/10 px-2.5 py-0.5 text-[11px] font-semibold text-forest sm:inline-block">
                                  Correct
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Weight & Difficulty */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="question-weight"
                          className="mb-1.5 block text-xs font-semibold text-ink"
                        >
                          Point weight (1–20)
                        </label>
                        <input
                          id="question-weight"
                          type="number"
                          min={1}
                          max={20}
                          value={activeQuestion.weight}
                          onChange={(e) =>
                            updateActiveQuestion({
                              weight: Number(e.target.value) || 1,
                            })
                          }
                          className="tabular-num h-11 w-full rounded-lg border border-border bg-white px-3.5 font-mono text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/10"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="question-difficulty"
                          className="mb-1.5 block text-xs font-semibold text-ink"
                        >
                          Difficulty level
                        </label>
                        <select
                          id="question-difficulty"
                          value={activeQuestion.difficulty ?? "medium"}
                          onChange={(e) =>
                            updateActiveQuestion({
                              difficulty: e.target.value as QuestionDifficulty,
                            })
                          }
                          className="h-11 w-full rounded-lg border border-border bg-white px-3.5 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/10"
                        >
                          <option value="easy">Easy</option>
                          <option value="medium">Medium</option>
                          <option value="hard">Hard</option>
                        </select>
                      </div>
                    </div>

                    {/* Optional Explanation */}
                    <div>
                      <label
                        htmlFor="question-explanation"
                        className="mb-1.5 block text-xs font-semibold text-ink"
                      >
                        Post-submission explanation{" "}
                        <span className="font-normal text-muted">(optional)</span>
                      </label>
                      <textarea
                        id="question-explanation"
                        rows={2}
                        value={activeQuestion.explanation ?? ""}
                        onChange={(e) =>
                          updateActiveQuestion({ explanation: e.target.value })
                        }
                        placeholder="Explain why the keyed option is correct for student review…"
                        className="w-full rounded-lg border border-border bg-white px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-gray-400 focus:border-brand focus:ring-2 focus:ring-brand/10"
                      />
                    </div>

                    {/* Optional External HTTPS / Cloudinary Image */}
                    <div>
                      <label
                        htmlFor="question-image-url"
                        className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink"
                      >
                        <ImageIcon size={13} className="text-muted" aria-hidden="true" />
                        External image URL{" "}
                        <span className="font-normal text-muted">
                          (optional HTTPS / Cloudinary — never ephemeral disk)
                        </span>
                      </label>
                      <input
                        id="question-image-url"
                        type="url"
                        value={activeQuestion.imageUrl ?? ""}
                        onChange={(e) =>
                          updateActiveQuestion({ imageUrl: e.target.value })
                        }
                        placeholder="https://res.cloudinary.com/..."
                        className="h-11 w-full rounded-lg border border-border bg-white px-3.5 text-sm text-ink outline-none placeholder:text-gray-400 focus:border-brand focus:ring-2 focus:ring-brand/10"
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </section>
        </div>
      </main>
    </div>
  );
}
