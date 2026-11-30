import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import {
  DEFAULT_SCA_ATTRIBUTES,
  DEFAULT_SCA_DEFECTS,
  SCA_ATTRIBUTES,
  SCA_FAULT_PENALTY,
  SCA_MAX_DEFECT_CUPS,
  SCA_TAINT_PENALTY,
  type ScaAttributes,
  type ScaDefects,
  type ScaEvaluation,
  type ScaEvaluationInput,
} from '@shared/types/sca.js';
import { calculateScaScore, formatScore } from '@shared/domain/scaCalculator.js';
import { ScaAttributeInput } from './ScaAttributeInput.js';
import { ScaClassificationBadge } from './ScaClassificationBadge.js';

interface ScaEvaluationFormProps {
  existingEvaluation: ScaEvaluation | null;
  isAuthenticated: boolean;
  submitting: boolean;
  onSubmit: (input: ScaEvaluationInput) => Promise<void>;
  onDelete?: () => Promise<void>;
}

export function ScaEvaluationForm({
  existingEvaluation,
  isAuthenticated,
  submitting,
  onSubmit,
  onDelete,
}: ScaEvaluationFormProps) {
  const formHeadingId = useId();
  const notesId = useId();

  const [attributes, setAttributes] = useState<ScaAttributes>(() =>
    existingEvaluation ? { ...existingEvaluation.attributes } : { ...DEFAULT_SCA_ATTRIBUTES }
  );
  const [defects, setDefects] = useState<ScaDefects>(() =>
    existingEvaluation ? { ...existingEvaluation.defects } : { ...DEFAULT_SCA_DEFECTS }
  );
  const [tastingNotes, setTastingNotes] = useState<string>(
    existingEvaluation?.tastingNotes ?? ''
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (existingEvaluation) {
      setAttributes({ ...existingEvaluation.attributes });
      setDefects({ ...existingEvaluation.defects });
      setTastingNotes(existingEvaluation.tastingNotes ?? '');
    } else {
      setAttributes({ ...DEFAULT_SCA_ATTRIBUTES });
      setDefects({ ...DEFAULT_SCA_DEFECTS });
      setTastingNotes('');
    }
    setConfirmDelete(false);
  }, [existingEvaluation]);

  const liveScore = useMemo(
    () => calculateScaScore(attributes, defects),
    [attributes, defects]
  );

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    try {
      await onSubmit({
        attributes,
        defects,
        ...(tastingNotes.trim() ? { tastingNotes: tastingNotes.trim() } : {}),
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Erro ao salvar sua avaliação.'
      );
    }
  };

  const adjustDefect = (kind: keyof ScaDefects, delta: number) => {
    setDefects((prev) => ({
      ...prev,
      [kind]: Math.max(0, Math.min(SCA_MAX_DEFECT_CUPS, prev[kind] + delta)),
    }));
  };

  if (!isAuthenticated) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <p className="font-semibold">Faça login no Reddit para avaliar</p>
        <p className="mt-1 text-xs text-amber-900">
          Cada membro autenticado pode enviar 1 avaliação SCA completa por café e editá-la quando quiser.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby={formHeadingId}
      className="space-y-4 pb-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={formHeadingId} className="text-sm font-bold text-[#261710]">
          {existingEvaluation
            ? 'Editar sua planilha SCA'
            : 'Preencher planilha sensorial SCA'}
        </h2>
        <button
          type="button"
          disabled={submitting}
          onClick={() => {
            setAttributes({ ...DEFAULT_SCA_ATTRIBUTES });
            setDefects({ ...DEFAULT_SCA_DEFECTS });
          }}
          className="text-xs font-medium text-[#9a4a16] underline-offset-2 hover:underline"
        >
          Resetar para 8.00
        </button>
      </div>

      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-900"
        >
          <span role="img" aria-label="Erro">
            ⚠️
          </span>{' '}
          {formError}
        </div>
      )}

      <fieldset className="space-y-2.5 border-0 p-0">
        <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#7a6457]">
          10 Atributos Sensoriais (6.00 a 10.00 • passo 0.25)
        </legend>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {SCA_ATTRIBUTES.map((def) => (
            <ScaAttributeInput
              key={def.key}
              definition={def}
              value={attributes[def.key]}
              disabled={submitting}
              onChange={(nextVal) =>
                setAttributes((prev) => ({ ...prev, [def.key]: nextVal }))
              }
            />
          ))}
        </div>
      </fieldset>

      <fieldset className="rounded-2xl border border-[#e7ddd2] bg-white p-3.5">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-[#7a6457]">
          Defeitos (Subtraídos da Nota Final)
        </legend>

        <div className="mt-1 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-xl border border-[#efe5d8] bg-[#faf6f1] px-3 py-2.5">
            <div>
              <p className="text-sm font-semibold text-[#261710]">
                Defeito Leve (Taint)
              </p>
              <p className="text-xs text-[#6c584c]">
                −{SCA_TAINT_PENALTY} pts por xícara
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={submitting || defects.taintCups <= 0}
                onClick={() => adjustDefect('taintCups', -1)}
                aria-label="Diminuir xícaras com defeito leve"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#dfd2c3] bg-white font-bold text-[#3d271d] disabled:opacity-40"
              >
                −
              </button>
              <span className="w-7 text-center text-sm font-bold tabular-nums">
                {defects.taintCups}
              </span>
              <button
                type="button"
                disabled={submitting || defects.taintCups >= SCA_MAX_DEFECT_CUPS}
                onClick={() => adjustDefect('taintCups', 1)}
                aria-label="Aumentar xícaras com defeito leve"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#dfd2c3] bg-white font-bold text-[#3d271d] disabled:opacity-40"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#efe5d8] bg-[#faf6f1] px-3 py-2.5">
            <div>
              <p className="text-sm font-semibold text-[#261710]">
                Defeito Grave (Fault)
              </p>
              <p className="text-xs text-[#6c584c]">
                −{SCA_FAULT_PENALTY} pts por xícara
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={submitting || defects.faultCups <= 0}
                onClick={() => adjustDefect('faultCups', -1)}
                aria-label="Diminuir xícaras com defeito grave"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#dfd2c3] bg-white font-bold text-[#3d271d] disabled:opacity-40"
              >
                −
              </button>
              <span className="w-7 text-center text-sm font-bold tabular-nums">
                {defects.faultCups}
              </span>
              <button
                type="button"
                disabled={submitting || defects.faultCups >= SCA_MAX_DEFECT_CUPS}
                onClick={() => adjustDefect('faultCups', 1)}
                aria-label="Aumentar xícaras com defeito grave"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#dfd2c3] bg-white font-bold text-[#3d271d] disabled:opacity-40"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </fieldset>

      <div className="rounded-2xl border border-[#e7ddd2] bg-white p-3.5">
        <label
          htmlFor={notesId}
          className="block text-sm font-semibold text-[#261710]"
        >
          Notas sensoriais e observações (opcional)
        </label>
        <p className="mt-0.5 text-xs text-[#6c584c]">
          Descreva aromas, sabores percebidos, receita ou temperatura de prova (até 400 caracteres).
        </p>
        <textarea
          id={notesId}
          name="tastingNotes"
          rows={3}
          maxLength={400}
          disabled={submitting}
          value={tastingNotes}
          onChange={(e) => setTastingNotes(e.target.value)}
          placeholder="Ex.: Chocolate meio amargo, melaço, acidez cítrica de laranja e corpo cremoso."
          className="mt-2 w-full rounded-xl border border-[#d6c7b7] bg-[#faf6f1] px-3 py-2 text-sm text-[#261710] placeholder:text-[#9c887b]"
        />
        <div className="mt-1 text-right text-[11px] tabular-nums text-[#7a6457]">
          {tastingNotes.length}/400
        </div>
      </div>

      {/* Sticky real-time SCA score footer */}
      <div className="sticky bottom-2 z-10 rounded-2xl border border-[#d8c3ae] bg-[#261710] p-3.5 text-[#faf6f1] shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-amber-200/80">
                Nota Final SCA
              </div>
              <div className="text-2xl font-extrabold leading-none tabular-nums">
                {formatScore(liveScore.finalScore)}
              </div>
            </div>
            <div className="space-y-1">
              <ScaClassificationBadge
                classification={liveScore.classification}
                label={liveScore.classificationLabel}
                size="sm"
              />
              <div className="text-[11px] tabular-nums text-amber-100/80">
                Soma: {formatScore(liveScore.rawScore)}
                {liveScore.defectPenalty > 0
                  ? ` − ${liveScore.defectPenalty} defeitos`
                  : ' • Sem defeitos'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {existingEvaluation && onDelete && !confirmDelete && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmDelete(true)}
                className="min-h-[42px] rounded-xl border border-red-400/50 px-3 py-2 text-xs font-semibold text-red-200 hover:bg-red-900/40"
              >
                Remover
              </button>
            )}

            {existingEvaluation && onDelete && confirmDelete && (
              <div className="flex items-center gap-1.5 rounded-xl bg-red-950/90 px-2.5 py-1.5">
                <span className="text-xs text-red-100">Excluir nota?</span>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    try {
                      await onDelete();
                      setConfirmDelete(false);
                    } catch (err) {
                      setFormError(
                        err instanceof Error ? err.message : 'Erro ao remover.'
                      );
                    }
                  }}
                  className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-red-500"
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg px-2 py-1 text-xs text-red-200 hover:bg-red-900"
                >
                  Cancelar
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[42px] rounded-xl bg-amber-600 px-4 py-2 text-sm font-bold text-white hover:bg-amber-500 disabled:opacity-50 transition-colors"
            >
              {submitting
                ? 'Salvando...'
                : existingEvaluation
                  ? 'Atualizar Avaliação'
                  : 'Enviar Avaliação SCA'}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
