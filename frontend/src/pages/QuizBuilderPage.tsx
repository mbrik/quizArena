import { ChangeEvent, FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertOctagon,
  CheckCircle2,
  CloudDownload,
  FileSpreadsheet,
  Image,
  Loader2,
  Plus,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { ErrorBanner } from "../components/ErrorBanner";
import { api } from "../lib/api";
import { AuthorQuestionInput, DirtyImportReport } from "../types/quizarena";

const SAMPLE_DIRTY_CSV = `prompt,optA,optB,optC,optD,correctIndex,weight,imageUrl
Quelle commande liste les conteneurs Docker actifs ?,docker ps,docker rm,docker login,docker init,0,2,
Bad,A,B,C,D,0,2,
Question avec options dupliquées ?,HTTP,HTTP,TCP,UDP,0,2,
Question avec mauvais index de réponse ?,Oui,Non,Peut-être,N/A,9,3,
Question avec pondération invalide ?,FastAPI,Flask,Django,Tornado,0,99,
Question avec image locale interdite ?,Option 1,Option 2,Option 3,Option 4,1,2,/uploads/local.png
Quel service héberge notre PostgreSQL gratuit ?,Neon / Supabase,Localhost disk,Redis only,FTP,0,3,https://res.cloudinary.com/demo/image/upload/sample.jpg`;

export function QuizBuilderPage() {
  const navigate = useNavigate();

  // Quiz metadata
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Software Engineering");
  const [durationMinutes, setDurationMinutes] = useState(5);
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [questions, setQuestions] = useState<AuthorQuestionInput[]>([]);

  // Manual question composer
  const [prompt, setPrompt] = useState("");
  const [options, setOptions] = useState<[string, string, string, string]>([
    "",
    "",
    "",
    "",
  ]);
  const [correctIndex, setCorrectIndex] = useState(0);
  const [weight, setWeight] = useState(2);
  const [imageUrl, setImageUrl] = useState("");

  // Dirty CSV / JSON import state
  const [importFormat, setImportFormat] = useState<"csv" | "json">("csv");
  const [rawImportText, setRawImportText] = useState("");
  const [importLoading, setImportLoading] = useState(false);
  const [importReport, setImportReport] = useState<DirtyImportReport | null>(null);

  // Open Trivia DB state
  const [openTdbAmount, setOpenTdbAmount] = useState(3);
  const [openTdbDifficulty, setOpenTdbDifficulty] = useState<"easy" | "medium" | "hard">(
    "medium",
  );
  const [simulateDowntime, setSimulateDowntime] = useState(false);
  const [openTdbLoading, setOpenTdbLoading] = useState(false);

  // Publish state
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleOptionChange = (index: number, value: string) => {
    setOptions((prev) => {
      const next = [...prev] as [string, string, string, string];
      next[index] = value;
      return next;
    });
  };

  const addManualQuestion = () => {
    setError(null);
    if (prompt.trim().length < 5 || options.some((o) => !o.trim())) {
      setError(
        new Error(
          "Saisissez un énoncé (min. 5 caractères) et les 4 options avant d'ajouter.",
        ),
      );
      return;
    }
    if (imageUrl.trim() && !imageUrl.trim().startsWith("https://")) {
      setError(
        new Error(
          "Utilisez uniquement une URL externe HTTPS (ex: Cloudinary) — jamais un chemin disque local.",
        ),
      );
      return;
    }

    setQuestions((prev) => [
      ...prev,
      {
        prompt: prompt.trim(),
        options: [
          options[0].trim(),
          options[1].trim(),
          options[2].trim(),
          options[3].trim(),
        ],
        correctIndex,
        weight,
        ...(imageUrl.trim() ? { imageUrl: imageUrl.trim() } : {}),
      },
    ]);
    setPrompt("");
    setOptions(["", "", "", ""]);
    setCorrectIndex(0);
    setWeight(2);
    setImageUrl("");
    setNotice("Question ajoutée au brouillon du quiz.");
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
      if (report.importedQuestions.length > 0) {
        setQuestions((prev) => [...prev, ...report.importedQuestions]);
      }
      setNotice(
        `Import terminé : ${report.importedCount} valide(s) ajoutée(s), ${report.rejectedCount} ligne(s) rejetée(s).`,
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
      setQuestions((prev) => [...prev, ...res.questions]);
      setNotice(
        `${res.importedCount} question(s) importée(s) depuis Open Trivia DB (${res.source}).`,
      );
    } catch (err) {
      setError(err);
    } finally {
      setOpenTdbLoading(false);
    }
  };

  const handlePublishQuiz = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.createQuiz({
        title,
        description,
        category,
        durationSeconds: Math.max(30, durationMinutes * 60),
        coverImageUrl: coverImageUrl.trim() || undefined,
        questions,
      });
      navigate("/");
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  const totalPoints = questions.reduce((acc, q) => acc + q.weight, 0);

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Studio Enseignant — Création & Import
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Composez des questions pondérées, importez un CSV/JSON &laquo; sale &raquo;
            avec rapport de rejets, ou interrogez Open Trivia DB.
          </p>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-800">
          Brouillon : {questions.length} question(s) · {totalPoints} pts
        </div>
      </div>

      {Boolean(error) && <ErrorBanner error={error} />}

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Column 1: Dirty CSV/JSON Importer + Open Trivia DB */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-indigo-600" />
                <h2 className="text-base font-bold text-slate-900">
                  Import CSV / JSON tolérant aux erreurs
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setImportFormat("csv");
                  setRawImportText(SAMPLE_DIRTY_CSV);
                }}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Charger un exemple CSV &laquo; sale &raquo;
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <select
                value={importFormat}
                onChange={(e) => setImportFormat(e.target.value as "csv" | "json")}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
              >
                <option value="csv">Format CSV</option>
                <option value="json">Format JSON</option>
              </select>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                <Upload className="h-3.5 w-3.5" />
                Importer un fichier
                <input
                  type="file"
                  accept=".csv,.json,text/csv,application/json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <textarea
              rows={6}
              value={rawImportText}
              onChange={(e) => setRawImportText(e.target.value)}
              placeholder="Collez votre CSV (prompt,optA,optB,optC,optD,correctIndex,weight,imageUrl) ou un tableau JSON..."
              className="mt-3 w-full rounded-xl border border-slate-300 p-3 font-mono text-xs outline-none focus:border-indigo-500"
            />

            <button
              type="button"
              disabled={importLoading || !rawImportText.trim()}
              onClick={runDirtyImport}
              className="mt-3 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600 disabled:opacity-50"
            >
              {importLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              Valider & Importer les lignes valides
            </button>

            {importReport && (
              <div className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                  <span className="text-slate-700">
                    Total analysé : {importReport.totalRows}
                  </span>
                  <span className="text-emerald-700">
                    Importées : {importReport.importedCount}
                  </span>
                  <span className="text-rose-700">
                    Rejetées : {importReport.rejectedCount}
                  </span>
                </div>

                {importReport.rejectedRows.length > 0 && (
                  <div className="space-y-2">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-rose-700">
                      <AlertOctagon className="h-4 w-4" />
                      Rapport des lignes rejetées
                    </p>
                    <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                      {importReport.rejectedRows.map((row) => (
                        <div
                          key={row.rowNumber}
                          className="rounded-lg border border-rose-200 bg-white p-2.5 text-xs"
                        >
                          <p className="font-semibold text-rose-700">
                            Ligne #{row.rowNumber}
                          </p>
                          <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                            {row.rawPreview}
                          </p>
                          <ul className="mt-1 list-disc ps-4 text-rose-800">
                            {row.reasons.map((reason, idx) => (
                              <li key={idx}>{reason}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2">
              <CloudDownload className="h-5 w-5 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">
                Import Open Trivia DB (opentdb.com)
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              L&apos;appel passe par le backend (cache + timeout 8s) pour éviter les
              pannes côté client.
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Nombre de questions
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={openTdbAmount}
                  onChange={(e) => setOpenTdbAmount(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Difficulté
                </label>
                <select
                  value={openTdbDifficulty}
                  onChange={(e) =>
                    setOpenTdbDifficulty(e.target.value as "easy" | "medium" | "hard")
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                >
                  <option value="easy">Facile</option>
                  <option value="medium">Moyenne</option>
                  <option value="hard">Difficile</option>
                </select>
              </div>
            </div>

            <label className="mt-3 flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={simulateDowntime}
                onChange={(e) => setSimulateDowntime(e.target.checked)}
              />
              Simuler une panne/timeout OpenTDB (test de résilience UI)
            </label>

            <button
              type="button"
              disabled={openTdbLoading}
              onClick={runOpenTdbImport}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {openTdbLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CloudDownload className="h-4 w-4" />
              )}
              Importer depuis Open Trivia DB
            </button>
          </section>
        </div>

        {/* Column 2: Manual Composer & Quiz Metadata Publish */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">
              Ajouter une question manuellement
            </h2>

            <div className="mt-4 space-y-3">
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Énoncé de la question..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />

              <div className="grid gap-2 sm:grid-cols-2">
                {options.map((opt, idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={opt}
                    onChange={(e) => handleOptionChange(idx, e.target.value)}
                    placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Bonne réponse
                  </label>
                  <select
                    value={correctIndex}
                    onChange={(e) => setCorrectIndex(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  >
                    <option value={0}>Option A</option>
                    <option value={1}>Option B</option>
                    <option value={2}>Option C</option>
                    <option value={3}>Option D</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Pondération (1–20 pts)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={weight}
                    onChange={(e) => setWeight(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="flex items-center gap-1 text-xs font-semibold text-slate-600">
                  <Image className="h-3.5 w-3.5" />
                  Image externe HTTPS / Cloudinary (optionnelle — jamais de disque local)
                </label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://res.cloudinary.com/..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>

              <button
                type="button"
                onClick={addManualQuestion}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Plus className="h-4 w-4" />
                Ajouter au brouillon
              </button>
            </div>
          </section>

          <form
            onSubmit={handlePublishQuiz}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <h2 className="text-base font-bold text-slate-900">
              Paramètres & Publication du Quiz
            </h2>

            <div className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Titre du quiz (ex: Examen GL Sprint 2)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description courte..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Catégorie"
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  placeholder="Durée (minutes)"
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <input
                type="url"
                value={coverImageUrl}
                onChange={(e) => setCoverImageUrl(e.target.value)}
                placeholder="URL couverture Cloudinary HTTPS (optionnelle)"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>

            {questions.length > 0 && (
              <div className="mt-4 max-h-48 space-y-2 overflow-y-auto rounded-xl bg-slate-50 p-3">
                {questions.map((q, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs shadow-2xs"
                  >
                    <span className="truncate font-medium text-slate-800">
                      {idx + 1}. {q.prompt} ({q.weight} pts)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQuestions((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-rose-500 hover:text-rose-700"
                      aria-label="Supprimer la question"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button
              type="submit"
              disabled={saving || questions.length === 0 || !title.trim()}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Publier le Quiz ({questions.length} questions · {totalPoints} pts)
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
