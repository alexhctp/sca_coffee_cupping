import {
  DEFAULT_LOCALE,
  getTranslations,
  type Locale,
} from '../i18n/index.js';

export type CoffeeProcess =
  | 'natural'
  | 'cereja_descascado'
  | 'lavado'
  | 'honey'
  | 'fermentado'
  | 'outro';

export type RoastLevel =
  | 'clara'
  | 'media_clara'
  | 'media'
  | 'media_escura'
  | 'escura';

export type BrewMethod =
  | 'cupping_sca'
  | 'v60'
  | 'espresso'
  | 'prensa_francesa'
  | 'aeropress'
  | 'clever'
  | 'outro';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

export const COFFEE_PROCESS_OPTIONS: readonly SelectOption<CoffeeProcess>[] = [
  { value: 'natural', label: 'Natural' },
  { value: 'cereja_descascado', label: 'Cereja Descascado' },
  { value: 'lavado', label: 'Lavado' },
  { value: 'honey', label: 'Honey / CD Semi-lavado' },
  { value: 'fermentado', label: 'Fermentado / Anaeróbico' },
  { value: 'outro', label: 'Outro' },
] as const;

export const ROAST_LEVEL_OPTIONS: readonly SelectOption<RoastLevel>[] = [
  { value: 'clara', label: 'Clara' },
  { value: 'media_clara', label: 'Média-Clara' },
  { value: 'media', label: 'Média' },
  { value: 'media_escura', label: 'Média-Escura' },
  { value: 'escura', label: 'Escura' },
] as const;

export const BREW_METHOD_OPTIONS: readonly SelectOption<BrewMethod>[] = [
  { value: 'cupping_sca', label: 'Cupping Oficial (SCA)' },
  { value: 'v60', label: 'V60 / Filtrado' },
  { value: 'espresso', label: 'Espresso' },
  { value: 'prensa_francesa', label: 'Prensa Francesa' },
  { value: 'aeropress', label: 'AeroPress' },
  { value: 'clever', label: 'Clever / Imersão' },
  { value: 'outro', label: 'Outro' },
] as const;

export type ScaAttributeKey =
  | 'fragranceAroma'
  | 'flavor'
  | 'aftertaste'
  | 'acidity'
  | 'body'
  | 'balance'
  | 'uniformity'
  | 'cleanCup'
  | 'sweetness'
  | 'overall';

export interface ScaAttributeDefinition {
  key: ScaAttributeKey;
  label: string;
  shortLabel: string;
  guide: string;
}

export const SCA_ATTRIBUTES: readonly ScaAttributeDefinition[] = [
  {
    key: 'fragranceAroma',
    label: 'Fragrância / Aroma',
    shortLabel: 'Aroma',
    guide: 'Intensidade e qualidade dos compostos aromáticos no pó seco e na infusão úmida.',
  },
  {
    key: 'flavor',
    label: 'Sabor',
    shortLabel: 'Sabor',
    guide: 'Caráter principal do café: combinação de sensações gustativas e aromáticas retronasais.',
  },
  {
    key: 'aftertaste',
    label: 'Finalização (Aftertaste)',
    shortLabel: 'Finaliz.',
    guide: 'Duração e qualidade agradável das notas que permanecem no paladar após engolir.',
  },
  {
    key: 'acidity',
    label: 'Acidez',
    shortLabel: 'Acidez',
    guide: 'Brilho, vivacidade e complexidade ácida (cítrica, málica, fosfórica) sem adstringência.',
  },
  {
    key: 'body',
    label: 'Corpo',
    shortLabel: 'Corpo',
    guide: 'Sensação tátil de peso, textura e viscosidade da bebida na boca.',
  },
  {
    key: 'balance',
    label: 'Equilíbrio',
    shortLabel: 'Equilíb.',
    guide: 'Harmonia entre sabor, finalização, acidez e corpo, sem nenhum elemento sobressair negativamente.',
  },
  {
    key: 'uniformity',
    label: 'Uniformidade',
    shortLabel: 'Uniform.',
    guide: 'Consistência sensorial entre as xícaras provadas da mesma amostra.',
  },
  {
    key: 'cleanCup',
    label: 'Xícara Limpa',
    shortLabel: 'Xíc. Limpa',
    guide: 'Ausência de sabores estranhos, interferências ou impressões negativas do início ao fim.',
  },
  {
    key: 'sweetness',
    label: 'Doçura',
    shortLabel: 'Doçura',
    guide: 'Percepção de plenitude doce natural oriunda dos carboidratos do grão maduro.',
  },
  {
    key: 'overall',
    label: 'Impressão Geral',
    shortLabel: 'Geral',
    guide: 'Avaliação holística do provador integrando complexidade, prazer e caráter da xícara.',
  },
] as const;

export const SCA_MIN_ATTRIBUTE_SCORE = 6.0;
export const SCA_MAX_ATTRIBUTE_SCORE = 10.0;
export const SCA_ATTRIBUTE_STEP = 0.25;
export const SCA_TAINT_PENALTY = 2;
export const SCA_FAULT_PENALTY = 4;
export const SCA_MAX_DEFECT_CUPS = 20;
export const MAX_PHOTO_ATTACHMENTS = 4;

export type ScaAttributes = Record<ScaAttributeKey, number>;

export const DEFAULT_SCA_ATTRIBUTES: ScaAttributes = {
  fragranceAroma: 8.0,
  flavor: 8.0,
  aftertaste: 8.0,
  acidity: 8.0,
  body: 8.0,
  balance: 8.0,
  uniformity: 8.0,
  cleanCup: 8.0,
  sweetness: 8.0,
  overall: 8.0,
};

export interface ScaDefects {
  taintCups: number;
  faultCups: number;
}

export const DEFAULT_SCA_DEFECTS: ScaDefects = {
  taintCups: 0,
  faultCups: 0,
};

export type ScaClassificationCode =
  | 'not_specialty'
  | 'very_good'
  | 'excellent'
  | 'outstanding';

export type ScaClassificationLabel = string;

export interface ScaScoreBreakdown {
  rawScore: number;
  defectPenalty: number;
  finalScore: number;
  classification: ScaClassificationCode;
  classificationLabel: ScaClassificationLabel;
}

export interface CoffeeSampleInput {
  name: string;
  roasterOrProducer: string;
  originRegion: string;
  variety: string;
  process: CoffeeProcess;
  processCustom?: string;
  roastLevel: RoastLevel;
  brewMethod: BrewMethod;
  brewMethodCustom?: string;
  description?: string;
  photoUrls?: string[];
}

export interface CoffeeSample extends CoffeeSampleInput {
  postId: string;
  subredditName: string;
  createdByUserId: string;
  createdByUsername: string;
  createdAt: number;
}

export interface ScaEvaluationInput {
  attributes: ScaAttributes;
  defects: ScaDefects;
  tastingNotes?: string;
  photoUrls?: string[];
}

export interface ScaEvaluation extends ScaEvaluationInput {
  userId: string;
  username: string;
  score: ScaScoreBreakdown;
  createdAt: number;
  updatedAt: number;
}

export interface AttributeCommunityStat {
  average: number;
  min: number;
  max: number;
}

export interface CommunityAggregate {
  totalEvaluations: number;
  averageFinalScore: number | null;
  minFinalScore: number | null;
  maxFinalScore: number | null;
  classification: ScaClassificationCode | null;
  classificationLabel: ScaClassificationLabel | null;
  averageDefectPenalty: number;
  attributes: Record<ScaAttributeKey, AttributeCommunityStat>;
  updatedAt: number;
}

export interface RecentCoffeeSummary {
  postId: string;
  postUrl: string;
  name: string;
  roasterOrProducer: string;
  originRegion: string;
  process: CoffeeProcess;
  processCustom?: string;
  coverPhotoUrl?: string;
  photoCount?: number;
  totalEvaluations: number;
  averageFinalScore: number | null;
  classification: ScaClassificationCode | null;
  classificationLabel: ScaClassificationLabel | null;
  createdAt: number;
}

export function getProcessLabel(
  process: CoffeeProcess,
  custom?: string,
  locale: Locale = DEFAULT_LOCALE
): string {
  if (process === 'outro' && custom?.trim()) {
    return custom.trim();
  }
  return getTranslations(locale).domain.processes[process] ?? process;
}

export function getRoastLevelLabel(
  roastLevel: RoastLevel,
  locale: Locale = DEFAULT_LOCALE
): string {
  return getTranslations(locale).domain.roastLevels[roastLevel] ?? roastLevel;
}

export function getBrewMethodLabel(
  brewMethod: BrewMethod,
  custom?: string,
  locale: Locale = DEFAULT_LOCALE
): string {
  if (brewMethod === 'outro' && custom?.trim()) {
    return custom.trim();
  }
  return getTranslations(locale).domain.brewMethods[brewMethod] ?? brewMethod;
}
