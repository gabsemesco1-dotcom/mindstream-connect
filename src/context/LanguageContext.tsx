import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  DEFAULT_LANGUAGE,
  SupportedLanguage,
  TranslationKey,
  TRANSLATIONS,
  getLanguageOption,
  isSupportedLanguage,
} from '../i18n';

export const LANGUAGE_STORAGE_KEY = 'mindstream_language';

const STUDENT_LEVEL_KEY_MAP: Record<string, TranslationKey> = {
  'High School': 'level.highSchool',
  'Undergraduate (First Year)': 'level.ug1',
  'Undergraduate (Sophomore)': 'level.ug2',
  'Undergraduate (Junior)': 'level.ug3',
  'Undergraduate (Senior)': 'level.ug4',
  'Postgraduate / PhD': 'level.postgrad',
  'Independent Researcher': 'level.researcher',
  'Working Professional': 'level.professional',
};

const FOCUS_CATEGORY_KEY_MAP: Record<string, TranslationKey> = {
  'Deep Focus': 'timer.cat.deepFocus',
  'Essay Writing': 'timer.cat.essayWriting',
  'Exam Drills': 'timer.cat.examDrills',
  'Coding Session': 'timer.cat.codingSession',
};

const AUTH_ERROR_KEY_MAP: Record<string, TranslationKey> = {
  'Password must be at least 6 characters long.': 'auth.err.passwordLength',
  'An account with this email already exists. Please sign in.': 'auth.err.emailExists',
  'No local account found for this email. Create an account or use Competition Demo.':
    'auth.err.noAccount',
  'Incorrect password. Please try again.': 'auth.err.wrongPassword',
  'External OAuth is disabled in Competition Demo mode. Use One-Click Demo or a local account.':
    'auth.err.oauthDisabled',
  'Email password reset is disabled in local demo mode. Create a new local account or enter Competition Demo.':
    'auth.err.resetDisabled',
};

export function interpolate(
  template: string,
  vars?: Record<string, string | number>
): string {
  if (!vars) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (full, key) => {
    const val = vars[key];
    return val !== undefined && val !== null ? String(val) : full;
  });
}

export function translateWithFallback(
  language: SupportedLanguage,
  key: TranslationKey,
  vars?: Record<string, string | number>
): string {
  const dict = TRANSLATIONS[language];
  const raw = (dict && dict[key]) || TRANSLATIONS[DEFAULT_LANGUAGE][key] || key;
  return interpolate(raw, vars);
}

export function readPersistedLanguage(): SupportedLanguage {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (isSupportedLanguage(saved)) return saved;
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_LANGUAGE;
}

interface LanguageContextValue {
  language: SupportedLanguage;
  intlLocale: string;
  setLanguage: (lang: SupportedLanguage) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  formatDate: (date: Date | string, options?: Intl.DateTimeFormatOptions) => string;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatTime: (date?: Date) => string;
  translateStudentLevel: (rawLevel?: string | null) => string;
  translateFocusCategory: (rawCategory: string) => string;
  translateAuthError: (rawMessage?: string | null) => string | null;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<SupportedLanguage>(readPersistedLanguage);

  const setLanguage = useCallback((nextLang: SupportedLanguage) => {
    const safeLang = isSupportedLanguage(nextLang) ? nextLang : DEFAULT_LANGUAGE;
    setLanguageState(safeLang);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, safeLang);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const intlLocale = useMemo(() => getLanguageOption(language).intlLocale, [language]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => {
      return translateWithFallback(language, key, vars);
    },
    [language]
  );

  const formatDate = useCallback(
    (input: Date | string, options?: Intl.DateTimeFormatOptions) => {
      let parsed: Date;
      if (input instanceof Date) {
        parsed = input;
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
        parsed = new Date(`${input.trim()}T00:00:00`);
      } else {
        parsed = new Date(input);
      }
      if (Number.isNaN(parsed.getTime())) {
        return typeof input === 'string' ? input : '';
      }
      try {
        return new Intl.DateTimeFormat(intlLocale, options).format(parsed);
      } catch {
        return parsed.toLocaleDateString('en-US', options);
      }
    },
    [intlLocale]
  );

  const formatNumber = useCallback(
    (value: number, options?: Intl.NumberFormatOptions) => {
      try {
        return new Intl.NumberFormat(intlLocale, options).format(value);
      } catch {
        return String(value);
      }
    },
    [intlLocale]
  );

  const formatTime = useCallback(
    (date: Date = new Date()) => {
      try {
        return new Intl.DateTimeFormat(intlLocale, {
          hour: '2-digit',
          minute: '2-digit',
        }).format(date);
      } catch {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
    },
    [intlLocale]
  );

  const translateStudentLevel = useCallback(
    (rawLevel?: string | null) => {
      if (!rawLevel) return t('brand.studentFallback');
      const key = STUDENT_LEVEL_KEY_MAP[rawLevel];
      return key ? t(key) : rawLevel;
    },
    [t]
  );

  const translateFocusCategory = useCallback(
    (rawCategory: string) => {
      const key = FOCUS_CATEGORY_KEY_MAP[rawCategory];
      return key ? t(key) : rawCategory;
    },
    [t]
  );

  const translateAuthError = useCallback(
    (rawMessage?: string | null) => {
      if (!rawMessage) return null;
      const key = AUTH_ERROR_KEY_MAP[rawMessage];
      return key ? t(key) : rawMessage;
    },
    [t]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      intlLocale,
      setLanguage,
      t,
      formatDate,
      formatNumber,
      formatTime,
      translateStudentLevel,
      translateFocusCategory,
      translateAuthError,
    }),
    [
      language,
      intlLocale,
      setLanguage,
      t,
      formatDate,
      formatNumber,
      formatTime,
      translateStudentLevel,
      translateFocusCategory,
      translateAuthError,
    ]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
