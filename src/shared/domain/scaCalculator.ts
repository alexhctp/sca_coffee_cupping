import {
  BREW_METHOD_OPTIONS,
  COFFEE_PROCESS_OPTIONS,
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

export function classifyScaScore(finalScore: number): {
  classification: ScaClassificationCode;
  classificationLabel: ScaClassificationLabel;
} {
  const normalized = roundToTwoDecimals(finalScore);
  if (normalized < 80) {
    return { classification: 'not_specialty', classificationLabel: 'Não Especial' };
  }
  if (normalized < 85) {
    return { classification: 'very_good', classificationLabel: 'Muito Bom' };
  }
  if (normalized < 90) {
    return { classification: 'excellent', classificationLabel: 'Excelente' };
  }
  return { classification: 'outstanding', classificationLabel: 'Excepcional' };
}

export function calculateScaScore(
  attributes: ScaAttributes,
  defects: ScaDefects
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
  const { classification, classificationLabel } = classifyScaScore(finalScore);

  return {
    rawScore,
    defectPenalty,
    finalScore,
    classification,
    classificationLabel,
  };
}

export function validateScaEvaluationInput(
  input: unknown
): ValidationOutcome<ScaEvaluationInput> {
  const errors: string[] = [];

  if (!input || typeof input !== 'object') {
    return { ok: false, errors: ['Payload de avaliação inválido.'] };
  }

  const record = input as Record<string, unknown>;
  const rawAttributes = record.attributes;
  const rawDefects = record.defects;
  const rawNotes = record.tastingNotes;

  if (!rawAttributes || typeof rawAttributes !== 'object') {
    errors.push('Os 10 atributos sensoriais são obrigatórios.');
  }

  const sanitizedAttributes = {} as ScaAttributes;
  if (rawAttributes && typeof rawAttributes === 'object') {
    const attrRecord = rawAttributes as Record<string, unknown>;
    for (const attr of SCA_ATTRIBUTES) {
      const val = attrRecord[attr.key];
      if (!isValidAttributeScore(val)) {
        errors.push(
          `${attr.label} deve estar entre 6.00 e 10.00 em incrementos de 0.25.`
        );
      } else {
        sanitizedAttributes[attr.key] = roundToTwoDecimals(val);
      }
    }
  }

  let taintCups = 0;
  let faultCups = 0;
  if (!rawDefects || typeof rawDefects !== 'object') {
    errors.push('O campo de defeitos é obrigatório.');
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
      errors.push(
        `Xícaras com defeito leve devem ser um número inteiro entre 0 e ${SCA_MAX_DEFECT_CUPS}.`
      );
    } else {
      taintCups = rawTaint;
    }

    if (
      typeof rawFault !== 'number' ||
      !Number.isInteger(rawFault) ||
      rawFault < 0 ||
      rawFault > SCA_MAX_DEFECT_CUPS
    ) {
      errors.push(
        `Xícaras com defeito grave devem ser um número inteiro entre 0 e ${SCA_MAX_DEFECT_CUPS}.`
      );
    } else {
      faultCups = rawFault;
    }
  }

  let tastingNotes: string | undefined;
  if (rawNotes !== undefined && rawNotes !== null) {
    if (typeof rawNotes !== 'string') {
      errors.push('Notas sensoriais devem ser um texto.');
    } else {
      const trimmed = rawNotes.trim();
      if (trimmed.length > 400) {
        errors.push('Notas sensoriais devem ter no máximo 400 caracteres.');
      } else if (trimmed.length > 0) {
        tastingNotes = trimmed;
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      attributes: sanitizedAttributes,
      defects: { taintCups, faultCups },
      ...(tastingNotes ? { tastingNotes } : {}),
    },
  };
}

function validateRequiredText(
  value: unknown,
  fieldLabel: string,
  minLen: number,
  maxLen: number,
  errors: string[]
): string {
  if (typeof value !== 'string') {
    errors.push(`${fieldLabel} é obrigatório.`);
    return '';
  }
  const trimmed = value.trim();
  if (trimmed.length < minLen || trimmed.length > maxLen) {
    errors.push(`${fieldLabel} deve ter entre ${minLen} e ${maxLen} caracteres.`);
  }
  return trimmed;
}

export function validateCoffeeSampleInput(
  input: unknown
): ValidationOutcome<CoffeeSampleInput> {
  const errors: string[] = [];

  if (!input || typeof input !== 'object') {
    return { ok: false, errors: ['Metadados do café inválidos.'] };
  }

  const record = input as Record<string, unknown>;

  const name = validateRequiredText(record.name, 'Nome do café', 2, 120, errors);
  const roasterOrProducer = validateRequiredText(
    record.roasterOrProducer,
    'Torrefação / Produtor',
    2,
    100,
    errors
  );
  const originRegion = validateRequiredText(
    record.originRegion,
    'Origem / Região',
    2,
    100,
    errors
  );
  const variety = validateRequiredText(record.variety, 'Variedade', 2, 80, errors);

  const rawProcess = record.process;
  if (typeof rawProcess !== 'string' || !VALID_PROCESSES.has(rawProcess)) {
    errors.push('Processo selecionado é inválido.');
  }

  let processCustom: string | undefined;
  if (rawProcess === 'outro') {
    processCustom = validateRequiredText(
      record.processCustom,
      'Descrição do processo customizado',
      2,
      60,
      errors
    );
  }

  const rawRoast = record.roastLevel;
  if (typeof rawRoast !== 'string' || !VALID_ROAST_LEVELS.has(rawRoast)) {
    errors.push('Nível de torra selecionado é inválido.');
  }

  const rawMethod = record.brewMethod;
  if (typeof rawMethod !== 'string' || !VALID_BREW_METHODS.has(rawMethod)) {
    errors.push('Método de preparo/prova selecionado é inválido.');
  }

  let brewMethodCustom: string | undefined;
  if (rawMethod === 'outro') {
    brewMethodCustom = validateRequiredText(
      record.brewMethodCustom,
      'Descrição do método customizado',
      2,
      60,
      errors
    );
  }

  let description: string | undefined;
  if (record.description !== undefined && record.description !== null) {
    if (typeof record.description !== 'string') {
      errors.push('Observações da amostra devem ser um texto.');
    } else {
      const trimmed = record.description.trim();
      if (trimmed.length > 500) {
        errors.push('Observações da amostra devem ter no máximo 500 caracteres.');
      } else if (trimmed.length > 0) {
        description = trimmed;
      }
    }
  }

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
  now = Date.now()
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
  const { classification, classificationLabel } = classifyScaScore(averageFinalScore);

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
