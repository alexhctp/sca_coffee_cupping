import { useCallback, useEffect, useRef, useState } from 'react';
import {
  exitExpandedMode,
  getWebViewMode,
  navigateTo,
  requestExpandedMode,
  showToast,
  type WebViewMode,
} from '@devvit/web/client';
import {
  getClassificationLabel,
  getTranslations,
} from '@shared/i18n/index.js';
import type {
  ApiErrorResponse,
  CreateCoffeeRequest,
  CreateCoffeeResponse,
  DeleteEvaluationResponse,
  EvaluationSortOption,
  InitResponse,
  ListEvaluationsResponse,
  UpsertEvaluationRequest,
  UpsertEvaluationResponse,
} from '@shared/types/api.js';
import { useI18n } from '../i18n/I18nContext.js';

async function readJsonOrError<T>(
  response: Response,
  httpErrorText: (status: number) => string
): Promise<T> {
  const data = (await response.json().catch(() => ({}))) as T & Partial<ApiErrorResponse>;
  if (!response.ok) {
    const details =
      Array.isArray(data.details) && data.details.length > 0
        ? ` ${data.details.join(' ')}`
        : '';
    throw new Error((data.error ?? httpErrorText(response.status)) + details);
  }
  return data;
}

export function safeShowToast(text: string): void {
  try {
    showToast(text);
  } catch {
    // Silent fallback outside Devvit runtime
  }
}

export function safeNavigateTo(url: string): void {
  try {
    navigateTo(url);
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export function useCoffeePost() {
  const { locale, applySubredditDefaultLocale } = useI18n();
  const localeRef = useRef(locale);
  localeRef.current = locale;

  const [data, setData] = useState<InitResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sort, setSort] = useState<EvaluationSortOption>('recent');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [webViewMode, setWebViewMode] = useState<WebViewMode>(() => {
    try {
      return getWebViewMode();
    } catch {
      return 'inline';
    }
  });

  // Sync root data-view-mode so CSS enables internal scroll ONLY in expanded mode
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.viewMode = webViewMode;
    }
  }, [webViewMode]);

  const loadInit = useCallback(async () => {
    const activeLocale = localeRef.current;
    const toasts = getTranslations(activeLocale).ui.toasts;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/init', {
        headers: { 'X-App-Locale': activeLocale },
      });
      const payload = await readJsonOrError<InitResponse>(res, toasts.httpError);
      if (payload.defaultLocale) {
        applySubredditDefaultLocale(payload.defaultLocale);
      }
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : toasts.loadError);
    } finally {
      setLoading(false);
    }
  }, [applySubredditDefaultLocale]);

  useEffect(() => {
    void loadInit();
  }, [loadInit]);

  useEffect(() => {
    const syncMode = () => {
      try {
        setWebViewMode(getWebViewMode());
      } catch {
        // Ignore outside Devvit runtime
      }
    };
    window.addEventListener('focus', syncMode);
    window.addEventListener('resize', syncMode);
    document.addEventListener('visibilitychange', syncMode);
    return () => {
      window.removeEventListener('focus', syncMode);
      window.removeEventListener('resize', syncMode);
      document.removeEventListener('visibilitychange', syncMode);
    };
  }, []);

  const announce = useCallback((msg: string) => {
    setStatusMessage(msg);
    safeShowToast(msg);
  }, []);

  const openExpandedMode = useCallback(
    (nativeEvent: MouseEvent, title?: string) => {
      try {
        requestExpandedMode(
          nativeEvent,
          'default',
          title ? { title } : undefined
        );
      } catch {
        // Fallback when running outside Reddit webview
      }
      setWebViewMode('expanded');
    },
    []
  );

  const toggleExpandedMode = useCallback(
    (nativeEvent: MouseEvent, title?: string) => {
      if (webViewMode === 'expanded') {
        try {
          exitExpandedMode(nativeEvent);
        } catch {
          // Fallback when running outside Reddit webview
        }
        setWebViewMode('inline');
      } else {
        openExpandedMode(nativeEvent, title);
      }
    },
    [webViewMode, openExpandedMode]
  );

  const fetchSortedEvaluations = useCallback(
    async (nextSort: EvaluationSortOption) => {
      const activeLocale = localeRef.current;
      const toasts = getTranslations(activeLocale).ui.toasts;
      setSort(nextSort);
      try {
        const res = await fetch(
          `/api/coffee/evaluations?sort=${encodeURIComponent(nextSort)}&page=1&limit=50`,
          {
            headers: { 'X-App-Locale': activeLocale },
          }
        );
        const payload = await readJsonOrError<ListEvaluationsResponse>(
          res,
          toasts.httpError
        );
        setData((prev) =>
          prev
            ? {
                ...prev,
                evaluations: payload.evaluations,
              }
            : prev
        );
      } catch (err) {
        announce(err instanceof Error ? err.message : toasts.sortError);
      }
    },
    [announce]
  );

  const saveMyEvaluation = useCallback(
    async (input: UpsertEvaluationRequest): Promise<UpsertEvaluationResponse> => {
      const activeLocale = localeRef.current;
      const toasts = getTranslations(activeLocale).ui.toasts;
      setSubmitting(true);
      try {
        const res = await fetch('/api/coffee/evaluations/me', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'X-App-Locale': activeLocale,
          },
          body: JSON.stringify(input),
        });
        const payload = await readJsonOrError<UpsertEvaluationResponse>(
          res,
          toasts.httpError
        );
        setData((prev) =>
          prev
            ? {
                ...prev,
                aggregate: payload.aggregate,
                myEvaluation: payload.evaluation,
                evaluations: payload.evaluations,
              }
            : prev
        );
        setSort('recent');
        const classLabel = getClassificationLabel(
          payload.evaluation.score.classification,
          activeLocale
        );
        announce(
          toasts.evaluationSaved(
            payload.evaluation.score.finalScore.toFixed(2),
            classLabel
          )
        );
        return payload;
      } finally {
        setSubmitting(false);
      }
    },
    [announce]
  );

  const deleteMyEvaluation = useCallback(async (): Promise<DeleteEvaluationResponse> => {
    const activeLocale = localeRef.current;
    const toasts = getTranslations(activeLocale).ui.toasts;
    setSubmitting(true);
    try {
      const res = await fetch('/api/coffee/evaluations/me', {
        method: 'DELETE',
        headers: { 'X-App-Locale': activeLocale },
      });
      const payload = await readJsonOrError<DeleteEvaluationResponse>(
        res,
        toasts.httpError
      );
      setData((prev) =>
        prev
          ? {
              ...prev,
              aggregate: payload.aggregate,
              myEvaluation: null,
              evaluations: payload.evaluations,
            }
          : prev
      );
      announce(toasts.evaluationDeleted);
      return payload;
    } finally {
      setSubmitting(false);
    }
  }, [announce]);

  const createCoffee = useCallback(
    async (input: CreateCoffeeRequest): Promise<CreateCoffeeResponse> => {
      const activeLocale = localeRef.current;
      const toasts = getTranslations(activeLocale).ui.toasts;
      setSubmitting(true);
      try {
        const res = await fetch('/api/coffees', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-App-Locale': activeLocale,
          },
          body: JSON.stringify(input),
        });
        const payload = await readJsonOrError<CreateCoffeeResponse>(
          res,
          toasts.httpError
        );
        announce(toasts.coffeeCreated(payload.coffee.name));
        return payload;
      } finally {
        setSubmitting(false);
      }
    },
    [announce]
  );

  return {
    data,
    loading,
    error,
    submitting,
    sort,
    statusMessage,
    webViewMode,
    reload: loadInit,
    openExpandedMode,
    toggleExpandedMode,
    fetchSortedEvaluations,
    saveMyEvaluation,
    deleteMyEvaluation,
    createCoffee,
  };
}
