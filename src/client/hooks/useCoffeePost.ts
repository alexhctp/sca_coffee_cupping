import { useCallback, useEffect, useState } from 'react';
import {
  exitExpandedMode,
  getWebViewMode,
  navigateTo,
  requestExpandedMode,
  showToast,
  type WebViewMode,
} from '@devvit/web/client';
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

async function readJsonOrError<T>(response: Response): Promise<T> {
  const data = (await response.json().catch(() => ({}))) as T & Partial<ApiErrorResponse>;
  if (!response.ok) {
    const details =
      Array.isArray(data.details) && data.details.length > 0
        ? ` ${data.details.join(' ')}`
        : '';
    throw new Error((data.error ?? `Erro HTTP ${response.status}`) + details);
  }
  return data;
}

export function safeShowToast(text: string): void {
  try {
    showToast(text);
  } catch {
    // Fallback silencioso fora do runtime Devvit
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

  const loadInit = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/init');
      const payload = await readJsonOrError<InitResponse>(res);
      setData(payload);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar os dados deste café.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInit();
  }, [loadInit]);

  useEffect(() => {
    const syncMode = () => {
      try {
        setWebViewMode(getWebViewMode());
      } catch {
        // Ignora fora do runtime Devvit
      }
    };
    window.addEventListener('focus', syncMode);
    return () => window.removeEventListener('focus', syncMode);
  }, []);

  const announce = useCallback((msg: string) => {
    setStatusMessage(msg);
    safeShowToast(msg);
  }, []);

  const toggleExpandedMode = useCallback(
    (nativeEvent: MouseEvent, title?: string) => {
      try {
        if (webViewMode === 'expanded') {
          exitExpandedMode(nativeEvent);
          setWebViewMode('inline');
        } else {
          requestExpandedMode(
            nativeEvent,
            'default',
            title ? { title } : undefined
          );
          setWebViewMode('expanded');
        }
      } catch {
        // Ignora quando executado fora do webview do Reddit
      }
    },
    [webViewMode]
  );

  const fetchSortedEvaluations = useCallback(async (nextSort: EvaluationSortOption) => {
    setSort(nextSort);
    try {
      const res = await fetch(
        `/api/coffee/evaluations?sort=${encodeURIComponent(nextSort)}&page=1&limit=50`
      );
      const payload = await readJsonOrError<ListEvaluationsResponse>(res);
      setData((prev) =>
        prev
          ? {
              ...prev,
              evaluations: payload.evaluations,
            }
          : prev
      );
    } catch (err) {
      announce(
        err instanceof Error ? err.message : 'Erro ao ordenar avaliações.'
      );
    }
  }, [announce]);

  const saveMyEvaluation = useCallback(
    async (input: UpsertEvaluationRequest): Promise<UpsertEvaluationResponse> => {
      setSubmitting(true);
      try {
        const res = await fetch('/api/coffee/evaluations/me', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const payload = await readJsonOrError<UpsertEvaluationResponse>(res);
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
        announce(
          `Avaliação salva! Nota final: ${payload.evaluation.score.finalScore.toFixed(2)} (${payload.evaluation.score.classificationLabel}).`
        );
        return payload;
      } finally {
        setSubmitting(false);
      }
    },
    [announce]
  );

  const deleteMyEvaluation = useCallback(async (): Promise<DeleteEvaluationResponse> => {
    setSubmitting(true);
    try {
      const res = await fetch('/api/coffee/evaluations/me', {
        method: 'DELETE',
      });
      const payload = await readJsonOrError<DeleteEvaluationResponse>(res);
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
      announce('Sua avaliação foi removida.');
      return payload;
    } finally {
      setSubmitting(false);
    }
  }, [announce]);

  const createCoffee = useCallback(
    async (input: CreateCoffeeRequest): Promise<CreateCoffeeResponse> => {
      setSubmitting(true);
      try {
        const res = await fetch('/api/coffees', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const payload = await readJsonOrError<CreateCoffeeResponse>(res);
        announce(`Novo post criado para "${payload.coffee.name}"!`);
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
    toggleExpandedMode,
    fetchSortedEvaluations,
    saveMyEvaluation,
    deleteMyEvaluation,
    createCoffee,
  };
}
