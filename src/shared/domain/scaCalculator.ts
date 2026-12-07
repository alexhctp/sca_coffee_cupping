import {
  DEFAULT_LOCALE,
  getClassificationLabel,
  getTranslations,
  type Locale,
} from '../i18n/index.js';
import {
  BREW_METHOD_OPTIONS,
  COFFEE_PROCESS_OPTIONS,
  MAX_PHOTO_ATTACHMENTS,
  ROAST_LEVEL_OPTIONS,
  SCA_ATTRIBUTES,
  SCA_ATTRIBUTE_STEP,
  SCA_FAULT_PENALTY,
  SCA_MAX_ATTRIBUTE_SCORE,
  SCA_MAX_DEFECT_CUPS,
  SCA_MIN_ATTRIBUTE_SCORE,
  SCA_TAINT_PENALTY,
  type AttributeCommunityStat,
  type BrewMethod,
  type CoffeeProcess,
  type CoffeeSampleInput,
  type CommunityAggregate,
  type RoastLevel,
  type ScaAttributeKey,
  type ScaAttributes,
  type ScaClassificationCode,
  type ScaClassificationLabel,
  type ScaDefects,
  type ScaEvaluation,
  type ScaEvaluationInput,
  type ScaScoreBreakdown,
} from '../types/sca.js';

export interface ValidationResult<T> {
  ok: true;
  value: T;
}

export interface ValidationFailure {
  ok: false;
  errors: string[];
}

export type ValidationOutcome<T> = ValidationResult<T> | ValidationFailure;

const VALID_PROCESSES = new Set<string>(COFFEE_PROCESS_OPTIONS.map((o) => o.value));
const VALID_ROAST_LEVELS = new Set<string>(ROAST_LEVEL_OPTIONS.map((o) => o.value));
const VALID_BREW_METHODS = new Set<string>(BREW_METHOD_OPTIONS.map((o) => o.value));

export function roundToTwoDecimals(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatScore(value: number): string {
  return roundToTwoDecimals(value).toFixed(2);
}

export function isValidAttributeScore(value: unknown): value is number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return false;
  }
  if (value < SCA_MIN_ATTRIBUTE_SCORE || value > SCA_MAX_ATTRIBUTE_SCORE) {
    return false;
  }
  const hundredths = value * 100;
  const rounded = Math.round(hundredths);
  if (Math.abs(hundredths - rounded) > 1e-6) {
    return false;
  }
  const stepHundredths = Math.round(SCA_ATTRIBUTE_STEP * 100);
  return rounded % stepHundredths === 0;
}

export function classifyScaScore(
  finalScore: number,
  locale: Locale = DEFAULT_LOCALE
): {
  classification: ScaClassificationCode;
  classificationLabel: ScaClassificationLabel;
} {
  const normalized = roundToTwoDecimals(finalScore);
  let classification: ScaClassificationCode;
  if (normalized < 80) {
    classification = 'not_specialty';
  } else if (normalized < 85) {
    classification = 'very_good';
  } else if (normalized < 90) {
    classification = 'excellent';
  } else {
    classification = 'outstanding';
  }
  return {
    classification,
    classificationLabel: getClassificationLabel(classification, locale),
  };
}

export function calculateScaScore(
  attributes: ScaAttributes,
  defects: ScaDefects,
  locale: Locale = DEFAULT_LOCALE
): ScaScoreBreakdown {
  let rawHundredths = 0;
  for (const attr of SCA_ATTRIBUTES) {
    rawHundredths += Math.round(attributes[attr.key] * 100);
  }

  const rawScore = rawHundredths / 100;
  const taintCups = Math.max(0, Math.trunc(defects.taintCups));
  const faultCups = Math.max(0, Math.trunc(defects.faultCups));
  const defectPenalty = taintCups * SCA_TAINT_PENALTY + faultCups * SCA_FAULT_PENALTY;
  const finalHundredths = Math.max(0, Math.min(10000, rawHundredths - defectPenalty * 100));
  const finalScore = finalHundredths / 100;
  const { classification, classificationLabel } = classifyScaScore(finalScore, locale);

  return {
    rawScore,
    defectPenalty,
    finalScore,
    classification,
    classificationLabel,
  };
}

export function isValidPhotoUrl(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 2048) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function validatePhotoUrls(
  raw: unknown,
  locale: Locale,
  errors: string[]
): string[] | undefined {
  if (raw === undefined || raw === null) {
    return undefined;
  }
  const t = getTranslations(locale).validation;
  if (!Array.isArray(raw)) {
    errors.push(t.photosMustBeList);
    return undefined;
  }
  if (raw.length > MAX_PHOTO_ATTACHMENTS) {
    errors.push(t.photosMaxCount(MAX_PHOTO_ATTACHMENTS));
    return undefined;
  }
  const validUrls: string[] = [];
  let hasInvalid = false;
  for (const item of raw) {
    if (!isValidPhotoUrl(item)) {
      hasInvalid = true;
    } else {
      const normalized = item.trim();
      if (!validUrls.includes(normalized)) {
        validUrls.push(normalized);
      }
    }
  }
  if (hasInvalid) {
    errors.push(t.invalidPhotoUrl);
    return undefined;
  }
  return validUrls.length > 0 ? validUrls : undefined;
}

export function validateScaEvaluationInput(
  input: unknown,
  locale: Locale = DEFAULT_LOCALE
): ValidationOutcome<ScaEvaluationInput> {
  const t = getTranslations(locale);
  const errors: string[] = [];

  if (!input || typeof input !== 'object') {
    return { ok: false, errors: [t.validation.invalidEvaluationPayload] };
  }

  const record = input as Record<string, unknown>;
  const rawAttributes = record.attributes;
  const rawDefects = record.defects;
  const rawNotes = record.tastingNotes;

  if (!rawAttributes || typeof rawAttributes !== 'object') {
    errors.push(t.validation.attributesRequired);
  }

  const sanitizedAttributes = {} as ScaAttributes;
  if (rawAttributes && typeof rawAttributes === 'object') {
    const attrRecord = rawAttributes as Record<string, unknown>;
    for (const attr of SCA_ATTRIBUTES) {
      const val = attrRecord[attr.key];
      if (!isValidAttributeScore(val)) {
        errors.push(
          t.validation.attributeOutOfRange(t.domain.attributes[attr.key].label)
        );
      } else {
        sanitizedAttributes[attr.key] = roundToTwoDecimals(val);
      }
    }
  }

  let taintCups = 0;
  let faultCups = 0;
  if (!rawDefects || typeof rawDefects !== 'object') {
    errors.push(t.validation.defectsRequired);
  } else {
    const defectRecord = rawDefects as Record<string, unknown>;
    const rawTaint = defectRecord.taintCups;
    const rawFault = defectRecord.faultCups;

    if (
      typeof rawTaint !== 'number' ||
      !Number.isInteger(rawTaint) ||
      rawTaint < 0 ||
      rawTaint > SCA_MAX_DEFECT_CUPS
    ) {
      errors.push(t.validation.taintCupsRange(SCA_MAX_DEFECT_CUPS));
    } else {
      taintCups = rawTaint;
    }

    if (
      typeof rawFault !== 'number' ||
      !Number.isInteger(rawFault) ||
      rawFault < 0 ||
      rawFault > SCA_MAX_DEFECT_CUPS
    ) {
      errors.push(t.validation.faultCupsRange(SCA_MAX_DEFECT_CUPS));
    } else {
      faultCups = rawFault;
    }
  }

  let tastingNotes: string | undefined;
  if (rawNotes !== undefined && rawNotes !== null) {
    if (typeof rawNotes !== 'string') {
      errors.push(t.validation.tastingNotesMustBeText);
    } else {
      const trimmed = rawNotes.trim();
      if (trimmed.length > 400) {
        errors.push(t.validation.tastingNotesMaxLength);
      } else if (trimmed.length > 0) {
        tastingNotes = trimmed;
      }
    }
  }

  const photoUrls = validatePhotoUrls(record.photoUrls, locale, errors);

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      attributes: sanitizedAttributes,
      defects: { taintCups, faultCups },
      ...(tastingNotes ? { tastingNotes } : {}),
      ...(photoUrls ? { photoUrls } : {}),
    },
  };
}

function validateRequiredText(
  value: unknown,
  fieldLabel: string,
  minLen: number,
  maxLen: number,
  errors: string[],
  locale: Locale
): string {
  const t = getTranslations(locale).validation;
  if (typeof value !== 'string') {
    errors.push(t.fieldRequired(fieldLabel));
    return '';
  }
  const trimmed = value.trim();
  if (trimmed.length < minLen || trimmed.length > maxLen) {
    errors.push(t.fieldLengthRange(fieldLabel, minLen, maxLen));
  }
  return trimmed;
}

export function validateCoffeeSampleInput(
  input: unknown,
  locale: Locale = DEFAULT_LOCALE
): ValidationOutcome<CoffeeSampleInput> {
  const t = getTranslations(locale).validation;
  const errors: string[] = [];

  if (!input || typeof input !== 'object') {
    return { ok: false, errors: [t.invalidCoffeePayload] };
  }

  const record = input as Record<string, unknown>;

  const name = validateRequiredText(
    record.name,
    t.fieldNames.coffeeName,
    2,
    120,
    errors,
    locale
  );
  const roasterOrProducer = validateRequiredText(
    record.roasterOrProducer,
    t.fieldNames.roasterOrProducer,
    2,
    100,
    errors,
    locale
  );
  const originRegion = validateRequiredText(
    record.originRegion,
    t.fieldNames.originRegion,
    2,
    100,
    errors,
    locale
  );
  const variety = validateRequiredText(
    record.variety,
    t.fieldNames.variety,
    2,
    80,
    errors,
    locale
  );

  const rawProcess = record.process;
  if (typeof rawProcess !== 'string' || !VALID_PROCESSES.has(rawProcess)) {
    errors.push(t.invalidProcess);
  }

  let processCustom: string | undefined;
  if (rawProcess === 'outro') {
    processCustom = validateRequiredText(
      record.processCustom,
      t.fieldNames.processCustom,
      2,
      60,
      errors,
      locale
    );
  }

  const rawRoast = record.roastLevel;
  if (typeof rawRoast !== 'string' || !VALID_ROAST_LEVELS.has(rawRoast)) {
    errors.push(t.invalidRoastLevel);
  }

  const rawMethod = record.brewMethod;
  if (typeof rawMethod !== 'string' || !VALID_BREW_METHODS.has(rawMethod)) {
    errors.push(t.invalidBrewMethod);
  }

  let brewMethodCustom: string | undefined;
  if (rawMethod === 'outro') {
    brewMethodCustom = validateRequiredText(
      record.brewMethodCustom,
      t.fieldNames.brewMethodCustom,
      2,
      60,
      errors,
      locale
    );
  }

  let description: string | undefined;
  if (record.description !== undefined && record.description !== null) {
    if (typeof record.description !== 'string') {
      errors.push(t.descriptionMustBeText);
    } else {
      const trimmed = record.description.trim();
      if (trimmed.length > 500) {
        errors.push(t.descriptionMaxLength);
      } else if (trimmed.length > 0) {
        description = trimmed;
      }
    }
  }

  const photoUrls = validatePhotoUrls(record.photoUrls, locale, errors);

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name,
      roasterOrProducer,
      originRegion,
      variety,
      process: rawProcess as CoffeeProcess,
      ...(processCustom ? { processCustom } : {}),
      roastLevel: rawRoast as RoastLevel,
      brewMethod: rawMethod as BrewMethod,
      ...(brewMethodCustom ? { brewMethodCustom } : {}),
      ...(description ? { description } : {}),
      ...(photoUrls ? { photoUrls } : {}),
    },
  };
}

export function createEmptyAggregate(now = Date.now()): CommunityAggregate {
  const attributes = {} as Record<ScaAttributeKey, AttributeCommunityStat>;
  for (const attr of SCA_ATTRIBUTES) {
    attributes[attr.key] = { average: 0, min: 0, max: 0 };
  }

  return {
    totalEvaluations: 0,
    averageFinalScore: null,
    minFinalScore: null,
    maxFinalScore: null,
    classification: null,
    classificationLabel: null,
    averageDefectPenalty: 0,
    attributes,
    updatedAt: now,
  };
}

export function computeCommunityAggregate(
  evaluations: readonly ScaEvaluation[],
  now = Date.now(),
  locale: Locale = DEFAULT_LOCALE
): CommunityAggregate {
  if (evaluations.length === 0) {
    return createEmptyAggregate(now);
  }

  const count = evaluations.length;
  let finalScoreSum = 0;
  let defectPenaltySum = 0;
  let minFinalScore = Number.POSITIVE_INFINITY;
  let maxFinalScore = Number.NEGATIVE_INFINITY;

  const attrSums = {} as Record<ScaAttributeKey, number>;
  const attrMins = {} as Record<ScaAttributeKey, number>;
  const attrMaxs = {} as Record<ScaAttributeKey, number>;

  for (const attr of SCA_ATTRIBUTES) {
    attrSums[attr.key] = 0;
    attrMins[attr.key] = Number.POSITIVE_INFINITY;
    attrMaxs[attr.key] = Number.NEGATIVE_INFINITY;
  }

  for (const evaluation of evaluations) {
    const finalScore = evaluation.score.finalScore;
    finalScoreSum += Math.round(finalScore * 100);
    defectPenaltySum += evaluation.score.defectPenalty;
    if (finalScore < minFinalScore) minFinalScore = finalScore;
    if (finalScore > maxFinalScore) maxFinalScore = finalScore;

    for (const attr of SCA_ATTRIBUTES) {
      const value = evaluation.attributes[attr.key];
      attrSums[attr.key] += Math.round(value * 100);
      if (value < attrMins[attr.key]) attrMins[attr.key] = value;
      if (value > attrMaxs[attr.key]) attrMaxs[attr.key] = value;
    }
  }

  const averageFinalScore = roundToTwoDecimals(finalScoreSum / 100 / count);
  const { classification, classificationLabel } = classifyScaScore(
    averageFinalScore,
    locale
  );

  const attributes = {} as Record<ScaAttributeKey, AttributeCommunityStat>;
  for (const attr of SCA_ATTRIBUTES) {
    attributes[attr.key] = {
      average: roundToTwoDecimals(attrSums[attr.key] / 100 / count),
      min: roundToTwoDecimals(attrMins[attr.key]),
      max: roundToTwoDecimals(attrMaxs[attr.key]),
    };
  }

  return {
    totalEvaluations: count,
    averageFinalScore,
    minFinalScore: roundToTwoDecimals(minFinalScore),
    maxFinalScore: roundToTwoDecimals(maxFinalScore),
    classification,
    classificationLabel,
    averageDefectPenalty: roundToTwoDecimals(defectPenaltySum / count),
    attributes,
    updatedAt: now,
  };
}
