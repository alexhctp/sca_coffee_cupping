import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  formatLocalizedDate,
  getClassificationLabel,
  getLocalizedBrewMethodOptions,
  getLocalizedProcessOptions,
  getLocalizedRoastOptions,
  getLocalizedScaAttributes,
  getTranslations,
  resolveLocale,
} from './index.js';
import {
  getBrewMethodLabel,
  getProcessLabel,
  getRoastLevelLabel,
} from '../types/sca.js';

function collectNonEmptyStringCheck(obj: unknown, path = ''): string[] {
  const emptyPaths: string[] = [];
  if (typeof obj === 'string') {
    if (obj.trim().length === 0) {
      emptyPaths.push(path);
    }
    return emptyPaths;
  }
  if (obj && typeof obj === 'object') {
    for (const [key, value] of Object.entries(obj)) {
      if (typeof value === 'function') continue;
      emptyPaths.push(
        ...collectNonEmptyStringCheck(value, path ? `${path}.${key}` : key)
      );
    }
  }
  return emptyPaths;
}

describe('shared/i18n', () => {
  it('resolve corretamente strings, arrays do Devvit settings e variantes regionais', () => {
    expect(resolveLocale('en')).toBe('en');
    expect(resolveLocale('en-US')).toBe('en');
    expect(resolveLocale('pt')).toBe('pt-BR');
    expect(resolveLocale('pt-BR')).toBe('pt-BR');
    expect(resolveLocale('pt_PT')).toBe('pt-BR');
    expect(resolveLocale('es')).toBe('es');
    expect(resolveLocale('es-MX')).toBe('es');
    expect(resolveLocale(['pt-BR'])).toBe('pt-BR');
    expect(resolveLocale(['es'])).toBe('es');
    expect(resolveLocale(undefined)).toBe(DEFAULT_LOCALE);
    expect(resolveLocale('fr-FR')).toBe('en');
    expect(resolveLocale('fr-FR', 'es')).toBe('es');
  });

  it('possui traduções não vazias para todos os locales suportados (en, pt-BR, es)', () => {
    expect(SUPPORTED_LOCALES).toEqual(['en', 'pt-BR', 'es']);
    for (const locale of SUPPORTED_LOCALES) {
      const dict = getTranslations(locale);
      expect(dict.locale).toBe(locale);
      expect(collectNonEmptyStringCheck(dict)).toEqual([]);
      expect(getLocalizedScaAttributes(locale)).toHaveLength(10);
      expect(getLocalizedProcessOptions(locale)).toHaveLength(6);
      expect(getLocalizedRoastOptions(locale)).toHaveLength(5);
      expect(getLocalizedBrewMethodOptions(locale)).toHaveLength(7);
    }
  });

  it('retorna rótulos localizados de domínio, classificações e datas', () => {
    expect(getProcessLabel('cereja_descascado', undefined, 'en')).toBe('Pulped Natural');
    expect(getProcessLabel('cereja_descascado', undefined, 'pt-BR')).toBe('Cereja Descascado');
    expect(getProcessLabel('cereja_descascado', undefined, 'es')).toBe('Despulpado Natural');
    expect(getProcessLabel('outro', 'Carbonic Maceration', 'en')).toBe('Carbonic Maceration');

    expect(getRoastLevelLabel('media_clara', 'en')).toBe('Light-Medium');
    expect(getRoastLevelLabel('media_clara', 'pt-BR')).toBe('Média-Clara');
    expect(getRoastLevelLabel('media_clara', 'es')).toBe('Medio-Claro');

    expect(getBrewMethodLabel('prensa_francesa', undefined, 'en')).toBe('French Press');
    expect(getBrewMethodLabel('prensa_francesa', undefined, 'pt-BR')).toBe('Prensa Francesa');
    expect(getBrewMethodLabel('prensa_francesa', undefined, 'es')).toBe('Prensa Francesa');

    expect(getClassificationLabel('outstanding', 'en')).toBe('Outstanding');
    expect(getClassificationLabel('outstanding', 'pt-BR')).toBe('Excepcional');
    expect(getClassificationLabel('outstanding', 'es')).toBe('Excepcional');

    const formattedEn = formatLocalizedDate(Date.UTC(2026, 10, 15, 12), 'en');
    const formattedEs = formatLocalizedDate(Date.UTC(2026, 10, 15, 12), 'es');
    expect(formattedEn).toContain('2026');
    expect(formattedEs).toContain('2026');
  });
});
