import type {
  BrewMethod,
  CoffeeProcess,
  RoastLevel,
  ScaAttributeDefinition,
  ScaAttributeKey,
  ScaClassificationCode,
  SelectOption,
} from '../types/sca.js';
import { en } from './locales/en.js';
import { es } from './locales/es.js';
import { ptBR } from './locales/pt-BR.js';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type Locale, type Translations } from './types.js';

export { DEFAULT_LOCALE, SUPPORTED_LOCALES };
export type { AttributeTranslation, Locale, Translations } from './types.js';

const DICTIONARIES: Record<Locale, Translations> = {
  en,
  'pt-BR': ptBR,
  es,
};

const PROCESS_ORDER: readonly CoffeeProcess[] = [
  'natural',
  'cereja_descascado',
  'lavado',
  'honey',
  'fermentado',
  'outro',
] as const;

const ROAST_ORDER: readonly RoastLevel[] = [
  'clara',
  'media_clara',
  'media',
  'media_escura',
  'escura',
] as const;

const BREW_METHOD_ORDER: readonly BrewMethod[] = [
  'cupping_sca',
  'v60',
  'espresso',
  'prensa_francesa',
  'aeropress',
  'clever',
  'outro',
] as const;

const SCA_ATTRIBUTE_ORDER: readonly ScaAttributeKey[] = [
  'fragranceAroma',
  'flavor',
  'aftertaste',
  'acidity',
  'body',
  'balance',
  'uniformity',
  'cleanCup',
  'sweetness',
  'overall',
] as const;

export function resolveLocale(raw: unknown, fallback: Locale = DEFAULT_LOCALE): Locale {
  const candidate = Array.isArray(raw) ? raw[0] : raw;
  if (typeof candidate !== 'string') {
    return fallback;
  }

  const normalized = candidate.trim().toLowerCase().replace(/_/g, '-');
  if (!normalized) {
    return fallback;
  }

  if (normalized === 'pt' || normalized.startsWith('pt-')) {
    return 'pt-BR';
  }
  if (normalized === 'es' || normalized.startsWith('es-')) {
    return 'es';
  }
  if (normalized === 'en' || normalized.startsWith('en-')) {
    return 'en';
  }

  return fallback;
}

export function isSupportedLocale(raw: unknown): raw is Locale {
  return typeof raw === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(raw);
}

export function getTranslations(locale: Locale = DEFAULT_LOCALE): Translations {
  return DICTIONARIES[locale] ?? DICTIONARIES[DEFAULT_LOCALE];
}

export function getLocalizedProcessOptions(
  locale: Locale = DEFAULT_LOCALE
): SelectOption<CoffeeProcess>[] {
  const dict = getTranslations(locale).domain.processes;
  return PROCESS_ORDER.map((value) => ({ value, label: dict[value] }));
}

export function getLocalizedRoastOptions(
  locale: Locale = DEFAULT_LOCALE
): SelectOption<RoastLevel>[] {
  const dict = getTranslations(locale).domain.roastLevels;
  return ROAST_ORDER.map((value) => ({ value, label: dict[value] }));
}

export function getLocalizedBrewMethodOptions(
  locale: Locale = DEFAULT_LOCALE
): SelectOption<BrewMethod>[] {
  const dict = getTranslations(locale).domain.brewMethods;
  return BREW_METHOD_ORDER.map((value) => ({ value, label: dict[value] }));
}

export function getLocalizedScaAttributes(
  locale: Locale = DEFAULT_LOCALE
): ScaAttributeDefinition[] {
  const dict = getTranslations(locale).domain.attributes;
  return SCA_ATTRIBUTE_ORDER.map((key) => ({
    key,
    label: dict[key].label,
    shortLabel: dict[key].shortLabel,
    guide: dict[key].guide,
  }));
}

export function getClassificationLabel(
  code: ScaClassificationCode,
  locale: Locale = DEFAULT_LOCALE
): string {
  return getTranslations(locale).domain.classifications[code];
}

export function formatLocalizedDate(epochMs: number, locale: Locale = DEFAULT_LOCALE): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(epochMs));
  } catch {
    return '';
  }
}
