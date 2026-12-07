import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  DEFAULT_SCA_ATTRIBUTES,
  DEFAULT_SCA_DEFECTS,
  type BrewMethod,
  type CoffeeProcess,
  type RoastLevel,
  type ScaAttributes,
  type ScaDefects,
} from '@shared/types/sca.js';
import type { CreateCoffeeRequest, CreateCoffeeResponse } from '@shared/types/api.js';
import {
  getLocalizedBrewMethodOptions,
  getLocalizedProcessOptions,
  getLocalizedRoastOptions,
  getLocalizedScaAttributes,
} from '@shared/i18n/index.js';
import {
  calculateScaScore,
  formatScore,
  validateCoffeeSampleInput,
} from '@shared/domain/scaCalculator.js';
import { useI18n } from '../i18n/I18nContext.js';
import { safeNavigateTo } from '../hooks/useCoffeePost.js';
import { PhotoAttachmentField } from './PhotoAttachmentField.js';
import { ScaAttributeInput } from './ScaAttributeInput.js';
import { ScaClassificationBadge } from './ScaClassificationBadge.js';

interface NewCoffeeFormProps {
  isAuthenticated: boolean;
  submitting: boolean;
  onCreateCoffee: (input: CreateCoffeeRequest) => Promise<CreateCoffeeResponse>;
}

export function NewCoffeeForm({
  isAuthenticated,
  submitting,
  onCreateCoffee,
}: NewCoffeeFormProps) {
  const { locale, t } = useI18n();
  const headingId = useId();
  const formRef = useRef<HTMLFormElement>(null);

  const processOptions = useMemo(() => getLocalizedProcessOptions(locale), [locale]);
  const roastOptions = useMemo(() => getLocalizedRoastOptions(locale), [locale]);
  const brewMethodOptions = useMemo(
    () => getLocalizedBrewMethodOptions(locale),
    [locale]
  );
  const localizedAttributes = useMemo(
    () => getLocalizedScaAttributes(locale),
    [locale]
  );

  const [name, setName] = useState('');
  const [roasterOrProducer, setRoasterOrProducer] = useState('');
  const [originRegion, setOriginRegion] = useState('');
  const [variety, setVariety] = useState('');
  const [process, setProcess] = useState<CoffeeProcess>('natural');
  const [processCustom, setProcessCustom] = useState('');
  const [roastLevel, setRoastLevel] = useState<RoastLevel>('media_clara');
  const [brewMethod, setBrewMethod] = useState<BrewMethod>('cupping_sca');
  const [brewMethodCustom, setBrewMethodCustom] = useState('');
  const [description, setDescription] = useState('');
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);

  const [includeInitialEval, setIncludeInitialEval] = useState(false);
  const [attributes, setAttributes] = useState<ScaAttributes>({
    ...DEFAULT_SCA_ATTRIBUTES,
  });
  const [defects, setDefects] = useState<ScaDefects>({ ...DEFAULT_SCA_DEFECTS });
  const [tastingNotes, setTastingNotes] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<CreateCoffeeResponse | null>(
    null
  );

  const initialScore = calculateScaScore(attributes, defects, locale);

  if (!isAuthenticated) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <p className="font-semibold">{t.ui.newCoffeeForm.loginRequiredTitle}</p>
        <p className="mt-1 text-xs text-amber-900">
          {t.ui.newCoffeeForm.loginRequiredDesc}
        </p>
      </div>
    );
  }

  if (createdResult) {
    return (
      <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-center space-y-3">
        <div className="text-2xl" aria-hidden="true">
          ☕
        </div>
        <h2 className="text-base font-bold text-emerald-950">
          {t.ui.newCoffeeForm.createdTitle}
        </h2>
        <p className="text-xs text-emerald-900">
          {t.ui.newCoffeeForm.createdPostPrefix}{' '}
          <strong>{createdResult.coffee.name}</strong>{' '}
          {t.ui.newCoffeeForm.createdPostMiddle}
          {createdResult.postedAs === 'APP'
            ? t.ui.newCoffeeForm.createdDescApp(
                createdResult.coffee.createdByUsername
              )
            : t.ui.newCoffeeForm.createdDescUser}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => safeNavigateTo(createdResult.postUrl)}
            className="min-h-[44px] rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-600"
          >
            {t.ui.newCoffeeForm.openCoffeePost}
          </button>
          <button
            type="button"
            onClick={() => {
              setCreatedResult(null);
              setName('');
              setRoasterOrProducer('');
              setOriginRegion('');
              setVariety('');
              setDescription('');
              setPhotoUrls([]);
              setTastingNotes('');
              setIncludeInitialEval(false);
            }}
            className="min-h-[44px] rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
          >
            {t.ui.newCoffeeForm.registerAnother}
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    const samplePayload = {
      name,
      roasterOrProducer,
      originRegion,
      variety,
      process,
      ...(process === 'outro' ? { processCustom } : {}),
      roastLevel,
      brewMethod,
      ...(brewMethod === 'outro' ? { brewMethodCustom } : {}),
      ...(description.trim() ? { description: description.trim() } : {}),
      ...(photoUrls.length > 0 ? { photoUrls } : {}),
    };

    const validation = validateCoffeeSampleInput(samplePayload, locale);
    if (!validation.ok) {
      setErrorMsg(validation.errors.join(' '));
      const firstInvalid = formRef.current?.querySelector<HTMLElement>(
        ':invalid, input[required]'
      );
      firstInvalid?.focus();
      return;
    }

    try {
      const created = await onCreateCoffee({
        coffee: validation.value,
        ...(includeInitialEval
          ? {
              initialEvaluation: {
                attributes,
                defects,
                ...(tastingNotes.trim()
                  ? { tastingNotes: tastingNotes.trim() }
                  : {}),
              },
            }
          : {}),
      });
      setCreatedResult(created);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t.ui.newCoffeeForm.createErrorFallback
      );
    }
  };

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      aria-labelledby={headingId}
      className="space-y-4"
    >
      <div>
        <h2 id={headingId} className="text-base font-bold text-[#261710]">
          {t.ui.newCoffeeForm.title}
        </h2>
        <p className="mt-0.5 text-xs text-[#6c584c]">
          {t.ui.newCoffeeForm.subtitle}
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-900"
        >
          <span role="img" aria-label={t.ui.common.errorIconAria}>
            ⚠️
          </span>{' '}
          {errorMsg}
        </div>
      )}

      <fieldset className="space-y-3 rounded-2xl border border-[#e7ddd2] bg-white p-3.5">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-[#7a6457]">
          {t.ui.newCoffeeForm.sampleMetadataLegend}
        </legend>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="coffee-name"
              className="block text-xs font-semibold text-[#261710]"
            >
              {t.ui.newCoffeeForm.coffeeNameLabel} <span aria-hidden="true">*</span>
            </label>
            <input
              id="coffee-name"
              name="name"
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.ui.newCoffeeForm.coffeeNamePlaceholder}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#d6c7b7] bg-[#faf6f1] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="coffee-roaster"
              className="block text-xs font-semibold text-[#261710]"
            >
              {t.ui.newCoffeeForm.roasterLabel} <span aria-hidden="true">*</span>
            </label>
            <input
              id="coffee-roaster"
              name="roasterOrProducer"
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={roasterOrProducer}
              onChange={(e) => setRoasterOrProducer(e.target.value)}
              placeholder={t.ui.newCoffeeForm.roasterPlaceholder}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#d6c7b7] bg-[#faf6f1] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="coffee-origin"
              className="block text-xs font-semibold text-[#261710]"
            >
              {t.ui.newCoffeeForm.originLabel} <span aria-hidden="true">*</span>
            </label>
            <input
              id="coffee-origin"
              name="originRegion"
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={originRegion}
              onChange={(e) => setOriginRegion(e.target.value)}
              placeholder={t.ui.newCoffeeForm.originPlaceholder}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#d6c7b7] bg-[#faf6f1] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="coffee-variety"
              className="block text-xs font-semibold text-[#261710]"
            >
              {t.ui.newCoffeeForm.varietyLabel} <span aria-hidden="true">*</span>
            </label>
            <input
              id="coffee-variety"
              name="variety"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={variety}
              onChange={(e) => setVariety(e.target.value)}
              placeholder={t.ui.newCoffeeForm.varietyPlaceholder}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#d6c7b7] bg-[#faf6f1] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="coffee-process"
              className="block text-xs font-semibold text-[#261710]"
            >
              {t.ui.newCoffeeForm.processLabel} <span aria-hidden="true">*</span>
            </label>
            <select
              id="coffee-process"
              name="process"
              required
              value={process}
              onChange={(e) => setProcess(e.target.value as CoffeeProcess)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#d6c7b7] bg-[#faf6f1] px-3 py-2 text-sm"
            >
              {processOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {process === 'outro' && (
              <input
                type="text"
                name="processCustom"
                required
                minLength={2}
                maxLength={60}
                value={processCustom}
                onChange={(e) => setProcessCustom(e.target.value)}
                placeholder={t.ui.newCoffeeForm.processCustomPlaceholder}
                aria-label={t.ui.newCoffeeForm.processCustomAria}
                className="mt-2 min-h-[42px] w-full rounded-xl border border-[#d6c7b7] bg-white px-3 py-2 text-sm"
              />
            )}
          </div>

          <div>
            <label
              htmlFor="coffee-roast"
              className="block text-xs font-semibold text-[#261710]"
            >
              {t.ui.newCoffeeForm.roastLabel} <span aria-hidden="true">*</span>
            </label>
            <select
              id="coffee-roast"
              name="roastLevel"
              required
              value={roastLevel}
              onChange={(e) => setRoastLevel(e.target.value as RoastLevel)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#d6c7b7] bg-[#faf6f1] px-3 py-2 text-sm"
            >
              {roastOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="coffee-method"
              className="block text-xs font-semibold text-[#261710]"
            >
              {t.ui.newCoffeeForm.methodLabel} <span aria-hidden="true">*</span>
            </label>
            <select
              id="coffee-method"
              name="brewMethod"
              required
              value={brewMethod}
              onChange={(e) => setBrewMethod(e.target.value as BrewMethod)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#d6c7b7] bg-[#faf6f1] px-3 py-2 text-sm"
            >
              {brewMethodOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {brewMethod === 'outro' && (
              <input
                type="text"
                name="brewMethodCustom"
                required
                minLength={2}
                maxLength={60}
                value={brewMethodCustom}
                onChange={(e) => setBrewMethodCustom(e.target.value)}
                placeholder={t.ui.newCoffeeForm.methodCustomPlaceholder}
                aria-label={t.ui.newCoffeeForm.methodCustomAria}
                className="mt-2 min-h-[42px] w-full rounded-xl border border-[#d6c7b7] bg-white px-3 py-2 text-sm"
              />
            )}
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="coffee-desc"
              className="block text-xs font-semibold text-[#261710]"
            >
              {t.ui.newCoffeeForm.descriptionLabel}
            </label>
            <textarea
              id="coffee-desc"
              name="description"
              rows={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t.ui.newCoffeeForm.descriptionPlaceholder}
              className="mt-1 w-full rounded-xl border border-[#d6c7b7] bg-[#faf6f1] px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2 border-t border-[#efe5d8] pt-3">
            <PhotoAttachmentField
              photos={photoUrls}
              onChange={setPhotoUrls}
              helperText={t.ui.photos.coffeeHelper}
              disabled={submitting}
            />
          </div>
        </div>
      </fieldset>

      <div className="rounded-2xl border border-[#e7ddd2] bg-white p-3.5">
        <div className="flex items-center gap-2.5">
          <input
            id="include-initial-eval"
            type="checkbox"
            checked={includeInitialEval}
            onChange={(e) => setIncludeInitialEval(e.target.checked)}
            className="h-4 w-4 rounded"
          />
          <label
            htmlFor="include-initial-eval"
            className="text-sm font-semibold text-[#261710]"
          >
            {t.ui.newCoffeeForm.includeInitialEvalLabel}
          </label>
        </div>

        {includeInitialEval && (
          <div className="mt-3 space-y-3 border-t border-[#efe5d8] pt-3">
            <div className="flex items-center justify-between rounded-xl bg-[#faf6f1] px-3 py-2">
              <span className="text-xs font-semibold text-[#5d493e]">
                {t.ui.newCoffeeForm.initialScorePreviewLabel}
              </span>
              <div className="flex items-center gap-2">
                <ScaClassificationBadge
                  classification={initialScore.classification}
                  size="sm"
                />
                <span className="text-base font-extrabold tabular-nums text-[#261710]">
                  {formatScore(initialScore.finalScore)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {localizedAttributes.map((def) => (
                <ScaAttributeInput
                  key={def.key}
                  definition={def}
                  value={attributes[def.key]}
                  disabled={submitting}
                  onChange={(val) =>
                    setAttributes((prev) => ({ ...prev, [def.key]: val }))
                  }
                />
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-[#faf6f1] px-2.5 py-2">
                <span>{t.ui.newCoffeeForm.taintCompact}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={t.ui.evaluationForm.decreaseTaintAria}
                    onClick={() =>
                      setDefects((d) => ({
                        ...d,
                        taintCups: Math.max(0, d.taintCups - 1),
                      }))
                    }
                    className="h-7 w-7 rounded border border-[#d6c7b7] bg-white font-bold"
                  >
                    −
                  </button>
                  <span className="w-5 text-center font-bold">{defects.taintCups}</span>
                  <button
                    type="button"
                    aria-label={t.ui.evaluationForm.increaseTaintAria}
                    onClick={() =>
                      setDefects((d) => ({
                        ...d,
                        taintCups: Math.min(20, d.taintCups + 1),
                      }))
                    }
                    className="h-7 w-7 rounded border border-[#d6c7b7] bg-white font-bold"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#faf6f1] px-2.5 py-2">
                <span>{t.ui.newCoffeeForm.faultCompact}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={t.ui.evaluationForm.decreaseFaultAria}
                    onClick={() =>
                      setDefects((d) => ({
                        ...d,
                        faultCups: Math.max(0, d.faultCups - 1),
                      }))
                    }
                    className="h-7 w-7 rounded border border-[#d6c7b7] bg-white font-bold"
                  >
                    −
                  </button>
                  <span className="w-5 text-center font-bold">{defects.faultCups}</span>
                  <button
                    type="button"
                    aria-label={t.ui.evaluationForm.increaseFaultAria}
                    onClick={() =>
                      setDefects((d) => ({
                        ...d,
                        faultCups: Math.min(20, d.faultCups + 1),
                      }))
                    }
                    className="h-7 w-7 rounded border border-[#d6c7b7] bg-white font-bold"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="initial-tasting-notes"
                className="block text-xs font-semibold text-[#261710]"
              >
                {t.ui.newCoffeeForm.initialNotesLabel}
              </label>
              <textarea
                id="initial-tasting-notes"
                rows={2}
                maxLength={400}
                value={tastingNotes}
                onChange={(e) => setTastingNotes(e.target.value)}
                placeholder={t.ui.newCoffeeForm.initialNotesPlaceholder}
                className="mt-1 w-full rounded-xl border border-[#d6c7b7] bg-[#faf6f1] px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="min-h-[46px] w-full rounded-xl bg-[#9a4a16] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#7f3b10] disabled:opacity-50 sm:w-auto transition-colors"
        >
          {submitting
            ? t.ui.newCoffeeForm.submittingPost
            : t.ui.newCoffeeForm.publishCoffeeCta}
        </button>
      </div>
    </form>
  );
}
