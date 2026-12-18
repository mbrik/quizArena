import { createContext, ReactNode, useContext, useEffect, useState } from "react";

export type Locale = "fr" | "ar";

const translations = {
  fr: {
    brandSubtitle: "Évaluations Chronométrées & Classements",
    navDashboard: "Tableau de bord",
    navBuilder: "Studio Quiz & Import",
    navLeaderboard: "Classement",
    navLogout: "Déconnexion",
    roleTeacher: "Enseignant",
    roleStudent: "Étudiant",
    coldStartTitle: "Réveil du serveur backend (Render Free Tier)...",
    coldStartBody:
      "L'API s'endort après 15 min d'inactivité (~30s de démarrage à froid). Merci de patienter sans recharger la page.",
    mockBadge: "Mode Mock",
    liveBadge: "Mode Live API",
  },
  ar: {
    brandSubtitle: "منصة الاختبارات الموقوتة والترتيب",
    navDashboard: "لوحة التحكم",
    navBuilder: "إنشاء واستيراد الاختبارات",
    navLeaderboard: "لوحة المتصدرين",
    navLogout: "تسجيل الخروج",
    roleTeacher: "أستاذ",
    roleStudent: "طالب",
    coldStartTitle: "جارٍ إيقاظ الخادم (Render المجاني)...",
    coldStartBody:
      "يدخل الخادم في وضع السكون بعد 15 دقيقة من الخمول (~30 ثانية للاستيقاظ). يرجى الانتظار.",
    mockBadge: "وضع المحاكاة",
    liveBadge: "وضع API المباشر",
  },
} as const;

type TranslationMap = (typeof translations)[Locale];

interface I18nContextValue {
  locale: Locale;
  isRtl: boolean;
  t: TranslationMap;
  toggleLocale: () => void;
}

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(() => {
    const saved = localStorage.getItem("quizarena_locale");
    return saved === "ar" ? "ar" : "fr";
  });

  useEffect(() => {
    const dir = locale === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    localStorage.setItem("quizarena_locale", locale);
  }, [locale]);

  const toggleLocale = () => {
    setLocale((prev) => (prev === "fr" ? "ar" : "fr"));
  };

  return (
    <I18nContext.Provider
      value={{
        locale,
        isRtl: locale === "ar",
        t: translations[locale],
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
