import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Languages } from "lucide-react";
import { useI18n, type Locale } from "../../lib/i18n";

interface LanguageOption {
  code: Locale;
  short: string;
  label: string;
  dir: "LTR" | "RTL";
}

const LOCALE_OPTIONS: readonly LanguageOption[] = [
  { code: "en", short: "EN", label: "English", dir: "LTR" },
  { code: "fr", short: "FR", label: "Français", dir: "LTR" },
  { code: "ar", short: "AR", label: "العربية", dir: "RTL" },
];

interface LanguageSwitcherProps {
  variant?: "compact" | "segmented";
  onSelect?: () => void;
}

export function LanguageSwitcher({
  variant = "compact",
  onSelect,
}: LanguageSwitcherProps) {
  const { locale, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    const onClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [open]);

  function handleSelect(next: Locale) {
    setLocale(next);
    setOpen(false);
    onSelect?.();
  }

  if (variant === "segmented") {
    return (
      <div
        role="group"
        aria-label={t.languageLabel}
        className="inline-flex w-full items-center gap-0.5 rounded-lg border border-border bg-paper-well p-0.5"
      >
        {LOCALE_OPTIONS.map((option) => {
          const active = locale === option.code;
          return (
            <button
              key={option.code}
              type="button"
              aria-pressed={active}
              title={`${option.label} (${option.dir})`}
              onClick={() => handleSelect(option.code)}
              className={`inline-flex min-h-8 flex-1 cursor-pointer items-center justify-center rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 ${
                active ? "bg-white text-forest shadow-xs" : "text-ink-soft hover:text-ink"
              }`}
            >
              {option.short}
            </button>
          );
        })}
      </div>
    );
  }

  const current =
    LOCALE_OPTIONS.find((option) => option.code === locale) ?? LOCALE_OPTIONS[0];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${t.languageLabel}: ${current.label}`}
        title={`${t.languageLabel}: ${current.label} (${current.dir})`}
        onClick={() => setOpen((prev) => !prev)}
        className="btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-canvas/80 px-2.5 text-xs font-semibold text-ink-soft transition-colors hover:border-border-strong hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
      >
        <Languages size={13} aria-hidden="true" />
        <span className="font-mono text-[11px]">{current.short}</span>
        <ChevronDown
          size={12}
          aria-hidden="true"
          className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t.languageLabel}
          className="animate-editorial-in absolute end-0 z-50 mt-2 w-44 rounded-xl border border-border-strong bg-white p-1.5 shadow-[0_12px_30px_-14px_rgba(23,23,23,0.2)]"
        >
          {LOCALE_OPTIONS.map((option) => {
            const active = locale === option.code;
            return (
              <button
                key={option.code}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => handleSelect(option.code)}
                className={`flex min-h-9 w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest/40 ${
                  active
                    ? "bg-sage/70 font-semibold text-forest"
                    : "text-ink hover:bg-canvas"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold">
                    {option.short}
                  </span>
                  <span>{option.label}</span>
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-ink-soft">
                  {option.dir}
                  {active && (
                    <Check size={12} className="text-forest" aria-hidden="true" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
