import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import {
  LOCALE_ORDER,
  translations,
  type Locale,
  type TranslationMap,
} from "./translations";

export type { Locale, TranslationMap };

const DEMO_TOPIC_TRANSLATIONS: Record<string, { fr: string; ar: string }> = {
  "Software Engineering": {
    fr: "Génie logiciel",
    ar: "هندسة البرمجيات",
  },
  "Computer Science": {
    fr: "Informatique",
    ar: "علوم الحاسوب",
  },
  Databases: {
    fr: "Bases de données",
    ar: "قواعد البيانات",
  },
};

const DEMO_QUIZ_TRANSLATIONS: Record<
  string,
  {
    fr: { title: string; description: string };
    ar: { title: string; description: string };
  }
> = {
  "Software Engineering & Web Architecture": {
    fr: {
      title: "Génie logiciel & Architecture Web",
      description:
        "Évaluation chronométrée couvrant les API REST, la modélisation UML, les pipelines CI/CD et le chronomètre serveur.",
    },
    ar: {
      title: "هندسة البرمجيات ومعمارية الويب",
      description:
        "اختبار موقوت يغطي واجهات REST ونمذجة UML ومسارات CI/CD ومؤقت الخادم المضاد للغش.",
    },
  },
  "PostgreSQL Indexing & Concurrency": {
    fr: {
      title: "Indexation PostgreSQL & Concurrence",
      description:
        "Optimisation des requêtes pour les classements pondérés, intégrité des clés étrangères et verrouillage de lignes.",
    },
    ar: {
      title: "فهرسة PostgreSQL والتزامن",
      description:
        "تخطيط الاستعلامات للوحات المتصدرين الموزونة وسلامة المفاتيح الأجنبية وأقفال الصفوف عند الإرسال المتزامن.",
    },
  },
  "Algorithms & Data Structures": {
    fr: {
      title: "Algorithmes & Structures de données",
      description:
        "Complexité asymptotique, arbres équilibrés, piles, files et fondamentaux du parcours de graphes.",
    },
    ar: {
      title: "الخوارزميات وهياكل البيانات",
      description:
        "التعقيد المقارب وأشجار البحث المتوازنة والمكدسات والأرتال وأساسيات اجتياز الرسوم البيانية.",
    },
  },
};

/**
 * Translates built-in demo topic labels for FR/AR while leaving
 * user-created topics untouched.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function translateTopic(topic: string, locale: Locale): string {
  if (locale === "en") return topic;
  return DEMO_TOPIC_TRANSLATIONS[topic]?.[locale] ?? topic;
}

/**
 * Translates built-in demo quiz title & description for FR/AR while
 * falling back to raw text for user-created quizzes.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function translateQuizCopy(
  quiz: { title: string; description: string },
  locale: Locale,
): { title: string; description: string } {
  if (locale === "en") return quiz;
  return DEMO_QUIZ_TRANSLATIONS[quiz.title]?.[locale] ?? quiz;
}

/**
 * Formats seconds using localized duration units (EN: 2m 30s, FR: 2 min 30 s, AR: 2 د 30 ث).
 */
// eslint-disable-next-line react-refresh/only-export-components
export function formatDurationLocalized(seconds: number, locale: Locale): string {
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;

  if (locale === "ar") {
    if (rem === 0) return `${mins} د`;
    return `${mins} د ${rem} ث`;
  }

  if (locale === "fr") {
    if (rem === 0) return `${mins} min`;
    return `${mins} min ${rem} s`;
  }

  if (rem === 0) return `${mins} min`;
  return `${mins}m ${rem}s`;
}

interface I18nContextValue {
  locale: Locale;
  isRtl: boolean;
  t: TranslationMap;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
}

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

function isSupportedLocale(value: string | null): value is Locale {
  return value === "en" || value === "fr" || value === "ar";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const saved = localStorage.getItem("quizarena_locale");
    return isSupportedLocale(saved) ? saved : "en";
  });

  useEffect(() => {
    const dir = locale === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    document.title = translations[locale].documentTitle;
    localStorage.setItem("quizarena_locale", locale);
  }, [locale]);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
  };

  const toggleLocale = () => {
    setLocaleState((prev) => {
      const idx = LOCALE_ORDER.indexOf(prev);
      return LOCALE_ORDER[(idx + 1) % LOCALE_ORDER.length];
    });
  };

  return (
    <I18nContext.Provider
      value={{
        locale,
        isRtl: locale === "ar",
        t: translations[locale],
        setLocale,
        toggleLocale,
      }}
    >
      {children}
    </I18nContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within I18nProvider");
  }
  return ctx;
}
