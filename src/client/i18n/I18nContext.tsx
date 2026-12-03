import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  DEFAULT_LOCALE,
  getTranslations,
  isSupportedLocale,
  resolveLocale,
  type Locale,
  type Translations,
} from '@shared/i18n/index.js';

const LOCALE_STORAGE_KEY = 'sca_ui_locale';

function readStoredLocale(): Locale | null {
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isSupportedLocale(raw)) {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredLocale(locale: Locale): void {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore when webview blocks localStorage
  }
}

function detectInitialLocale(): { locale: Locale; hasManualOverride: boolean } {
  const stored = readStoredLocale();
  if (stored) {
    return { locale: stored, hasManualOverride: true };
  }
  const browserLang =
    typeof navigator !== 'undefined' ? navigator.language : undefined;
  return {
    locale: resolveLocale(browserLang, DEFAULT_LOCALE),
    hasManualOverride: false,
  };
}

interface I18nContextValue {
  locale: Locale;
  t: Translations;
  setLocale: (next: Locale) => void;
  applySubredditDefaultLocale: (subredditLocale: Locale) => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(detectInitialLocale);

  const setLocale = useCallback((next: Locale) => {
    writeStoredLocale(next);
    setState({ locale: next, hasManualOverride: true });
  }, []);

  const applySubredditDefaultLocale = useCallback((subredditLocale: Locale) => {
    setState((prev) => {
      if (prev.hasManualOverride) {
        return prev;
      }
      if (prev.locale === subredditLocale) {
        return prev;
      }
      return { locale: subredditLocale, hasManualOverride: false };
    });
  }, []);

  const t = useMemo(() => getTranslations(state.locale), [state.locale]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = state.locale;
      document.title = t.meta.documentTitle;
    }
  }, [state.locale, t.meta.documentTitle]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale: state.locale,
      t,
      setLocale,
      applySubredditDefaultLocale,
    }),
    [state.locale, t, setLocale, applySubredditDefaultLocale]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}
