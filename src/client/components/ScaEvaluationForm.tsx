import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import {
  DEFAULT_SCA_ATTRIBUTES,
  DEFAULT_SCA_DEFECTS,
  SCA_FAULT_PENALTY,
  SCA_MAX_DEFECT_CUPS,
  SCA_TAINT_PENALTY,
  type ScaAttributes,
  type ScaDefects,
  type ScaEvaluation,
  type ScaEvaluationInput,
} from '@shared/types/sca.js';
import { getLocalizedScaAttributes } from '@shared/i18n/index.js';
import { calculateScaScore, formatScore } from '@shared/domain/scaCalculator.js';
import { useI18n } from '../i18n/I18nContext.js';
import { PhotoAttachmentField } from './PhotoAttachmentField.js';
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
  const { locale, t } = useI18n();
  const formHeadingId = useId();
  const notesId = useId();
  const localizedAttributes = useMemo(
    () => getLocalizedScaAttributes(locale),
    [locale]
  );

  const [attributes, setAttributes] = useState<ScaAttributes>(() =>
    existingEvaluation ? { ...existingEvaluation.attributes } : { ...DEFAULT_SCA_ATTRIBUTES }
  );
  const [defects, setDefects] = useState<ScaDefects>(() =>
    existingEvaluation ? { ...existingEvaluation.defects } : { ...DEFAULT_SCA_DEFECTS }
  );
  const [tastingNotes, setTastingNotes] = useState<string>(
    existingEvaluation?.tastingNotes ?? ''
  );
  const [photoUrls, setPhotoUrls] = useState<string[]>(
    existingEvaluation?.photoUrls ?? []
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (existingEvaluation) {
      setAttributes({ ...existingEvaluation.attributes });
      setDefects({ ...existingEvaluation.defects });
      setTastingNotes(existingEvaluation.tastingNotes ?? '');
      setPhotoUrls(existingEvaluation.photoUrls ?? []);
    } else {
      setAttributes({ ...DEFAULT_SCA_ATTRIBUTES });
      setDefects({ ...DEFAULT_SCA_DEFECTS });
      setTastingNotes('');
      setPhotoUrls([]);
    }
    setConfirmDelete(false);
  }, [existingEvaluation]);

  const liveScore = useMemo(
    () => calculateScaScore(attributes, defects, locale),
    [attributes, defects, locale]
  );

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    try {
      await onSubmit({
        attributes,
        defects,
        ...(tastingNotes.trim() ? { tastingNotes: tastingNotes.trim() } : {}),
        ...(photoUrls.length > 0 ? { photoUrls } : {}),
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : t.ui.evaluationForm.saveErrorFallback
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
        <p className="font-semibold">{t.ui.evaluationForm.loginRequiredTitle}</p>
        <p className="mt-1 text-xs text-amber-900">
          {t.ui.evaluationForm.loginRequiredDesc}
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
            ? t.ui.evaluationForm.editSheetTitle
            : t.ui.evaluationForm.fillSheetTitle}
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
          {t.ui.evaluationForm.resetToEight}
        </button>
      </div>

      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-900"
        >
          <span role="img" aria-label={t.ui.common.errorIconAria}>
            ⚠️
          </span>{' '}
          {formError}
        </div>
      )}

      <fieldset className="space-y-2.5 border-0 p-0">
        <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#7a6457]">
          {t.ui.evaluationForm.attributesLegend}
        </legend>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {localizedAttributes.map((def) => (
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
          {t.ui.evaluationForm.defectsLegend}
        </legend>

        <div className="mt-1 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-xl border border-[#efe5d8] bg-[#faf6f1] px-3 py-2.5">
            <div>
              <p className="text-sm font-semibold text-[#261710]">
                {t.ui.evaluationForm.taintTitle}
              </p>
              <p className="text-xs text-[#6c584c]">
                {t.ui.evaluationForm.ptsPerCup(SCA_TAINT_PENALTY)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={submitting || defects.taintCups <= 0}
                onClick={() => adjustDefect('taintCups', -1)}
                aria-label={t.ui.evaluationForm.decreaseTaintAria}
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
                aria-label={t.ui.evaluationForm.increaseTaintAria}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#dfd2c3] bg-white font-bold text-[#3d271d] disabled:opacity-40"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#efe5d8] bg-[#faf6f1] px-3 py-2.5">
            <div>
              <p className="text-sm font-semibold text-[#261710]">
                {t.ui.evaluationForm.faultTitle}
              </p>
              <p className="text-xs text-[#6c584c]">
                {t.ui.evaluationForm.ptsPerCup(SCA_FAULT_PENALTY)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={submitting || defects.faultCups <= 0}
                onClick={() => adjustDefect('faultCups', -1)}
                aria-label={t.ui.evaluationForm.decreaseFaultAria}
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
                aria-label={t.ui.evaluationForm.increaseFaultAria}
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
          {t.ui.evaluationForm.tastingNotesLabel}
        </label>
        <p className="mt-0.5 text-xs text-[#6c584c]">
          {t.ui.evaluationForm.tastingNotesHelp}
        </p>
        <textarea
          id={notesId}
          name="tastingNotes"
          rows={3}
          maxLength={400}
          disabled={submitting}
          value={tastingNotes}
          onChange={(e) => setTastingNotes(e.target.value)}
          placeholder={t.ui.evaluationForm.tastingNotesPlaceholder}
          className="mt-2 w-full rounded-xl border border-[#d6c7b7] bg-[#faf6f1] px-3 py-2 text-sm text-[#261710] placeholder:text-[#9c887b]"
        />
        <div className="mt-1 text-right text-[11px] tabular-nums text-[#7a6457]">
          {tastingNotes.length}/400
        </div>
      </div>

      <div className="rounded-2xl border border-[#e7ddd2] bg-white p-3.5">
        <PhotoAttachmentField
          photos={photoUrls}
          onChange={setPhotoUrls}
          helperText={t.ui.photos.evaluationHelper}
          disabled={submitting}
        />
      </div>

      {/* Sticky real-time SCA score footer */}
      <div className="sticky bottom-2 z-10 rounded-2xl border border-[#d8c3ae] bg-[#261710] p-3.5 text-[#faf6f1] shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-amber-200/80">
                {t.ui.evaluationForm.finalScoreLabel}
              </div>
              <div className="text-2xl font-extrabold leading-none tabular-nums">
                {formatScore(liveScore.finalScore)}
              </div>
            </div>
            <div className="space-y-1">
              <ScaClassificationBadge
                classification={liveScore.classification}
                size="sm"
              />
              <div className="text-[11px] tabular-nums text-amber-100/80">
                {t.ui.evaluationForm.rawSumLabel} {formatScore(liveScore.rawScore)}
                {liveScore.defectPenalty > 0
                  ? t.ui.evaluationForm.defectsCountSuffix(liveScore.defectPenalty)
                  : t.ui.evaluationForm.noDefectsSuffix}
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
                {t.ui.evaluationForm.remove}
              </button>
            )}

            {existingEvaluation && onDelete && confirmDelete && (
              <div className="flex items-center gap-1.5 rounded-xl bg-red-950/90 px-2.5 py-1.5">
                <span className="text-xs text-red-100">
                  {t.ui.evaluationForm.deleteConfirmPrompt}
                </span>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    try {
                      await onDelete();
                      setConfirmDelete(false);
                    } catch (err) {
                      setFormError(
                        err instanceof Error
                          ? err.message
                          : t.ui.evaluationForm.removeErrorFallback
                      );
                    }
                  }}
                  className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-red-500"
                >
                  {t.ui.evaluationForm.confirm}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg px-2 py-1 text-xs text-red-200 hover:bg-red-900"
                >
                  {t.ui.evaluationForm.cancel}
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[42px] rounded-xl bg-amber-600 px-4 py-2 text-sm font-bold text-white hover:bg-amber-500 disabled:opacity-50 transition-colors"
            >
              {submitting
                ? t.ui.evaluationForm.saving
                : existingEvaluation
                  ? t.ui.evaluationForm.updateEvaluation
                  : t.ui.evaluationForm.submitEvaluation}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
