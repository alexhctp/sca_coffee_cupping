import { describe, expect, it } from 'vitest';
import {
  calculateScaScore,
  classifyScaScore,
  computeCommunityAggregate,
  isValidAttributeScore,
  validateCoffeeSampleInput,
  validateScaEvaluationInput,
} from './scaCalculator.js';
import {
  DEFAULT_SCA_ATTRIBUTES,
  type ScaAttributes,
  type ScaEvaluation,
} from '../types/sca.js';

function makeAttributes(value: number): ScaAttributes {
  return {
    fragranceAroma: value,
    flavor: value,
    aftertaste: value,
    acidity: value,
    body: value,
    balance: value,
    uniformity: value,
    cleanCup: value,
    sweetness: value,
    overall: value,
  };
}

describe('scaCalculator', () => {
  describe('isValidAttributeScore', () => {
    it('aceita limites 6.00 e 10.00 e incrementos de 0.25', () => {
      expect(isValidAttributeScore(6)).toBe(true);
      expect(isValidAttributeScore(6.25)).toBe(true);
      expect(isValidAttributeScore(7.5)).toBe(true);
      expect(isValidAttributeScore(8.75)).toBe(true);
      expect(isValidAttributeScore(10)).toBe(true);
    });

    it('rejeita valores fora do intervalo ou passos inválidos', () => {
      expect(isValidAttributeScore(5.75)).toBe(false);
      expect(isValidAttributeScore(10.25)).toBe(false);
      expect(isValidAttributeScore(7.1)).toBe(false);
      expect(isValidAttributeScore(8.33)).toBe(false);
      expect(isValidAttributeScore(Number.NaN)).toBe(false);
      expect(isValidAttributeScore('8.00')).toBe(false);
    });
  });

  describe('calculateScaScore e classifyScaScore', () => {
    it('calcula soma exata sem defeitos e classifica corretamente nas fronteiras em en, pt-BR e es', () => {
      expect(classifyScaScore(79.75)).toEqual({
        classification: 'not_specialty',
        classificationLabel: 'Not Specialty',
      });
      expect(classifyScaScore(80)).toEqual({
        classification: 'very_good',
        classificationLabel: 'Very Good',
      });
      expect(classifyScaScore(84.99)).toEqual({
        classification: 'very_good',
        classificationLabel: 'Very Good',
      });
      expect(classifyScaScore(85)).toEqual({
        classification: 'excellent',
        classificationLabel: 'Excellent',
      });
      expect(classifyScaScore(89.99)).toEqual({
        classification: 'excellent',
        classificationLabel: 'Excellent',
      });
      expect(classifyScaScore(90)).toEqual({
        classification: 'outstanding',
        classificationLabel: 'Outstanding',
      });
      expect(classifyScaScore(100)).toEqual({
        classification: 'outstanding',
        classificationLabel: 'Outstanding',
      });

      expect(classifyScaScore(79.75, 'pt-BR').classificationLabel).toBe('Não Especial');
      expect(classifyScaScore(82, 'pt-BR').classificationLabel).toBe('Muito Bom');
      expect(classifyScaScore(87, 'pt-BR').classificationLabel).toBe('Excelente');
      expect(classifyScaScore(92, 'pt-BR').classificationLabel).toBe('Excepcional');

      expect(classifyScaScore(79.75, 'es').classificationLabel).toBe('No Especial');
      expect(classifyScaScore(82, 'es').classificationLabel).toBe('Muy Bueno');
      expect(classifyScaScore(87, 'es').classificationLabel).toBe('Excelente');
      expect(classifyScaScore(92, 'es').classificationLabel).toBe('Excepcional');
    });

    it('subtrai 2 pontos por defeito leve e 4 pontos por defeito grave', () => {
      const attrs: ScaAttributes = {
        fragranceAroma: 8.75,
        flavor: 8.5,
        aftertaste: 8.5,
        acidity: 8.75,
        body: 8.25,
        balance: 8.5,
        uniformity: 9.0,
        cleanCup: 9.0,
        sweetness: 8.75,
        overall: 8.5,
      };
      // Soma bruta = 86.50; defeitos = 1 leve (2) + 1 grave (4) = 6 => final = 80.50
      const result = calculateScaScore(attrs, { taintCups: 1, faultCups: 1 });
      expect(result.rawScore).toBe(86.5);
      expect(result.defectPenalty).toBe(6);
      expect(result.finalScore).toBe(80.5);
      expect(result.classification).toBe('very_good');
    });

    it('faz clamp da nota final em 0 quando os defeitos excedem a soma bruta', () => {
      const result = calculateScaScore(makeAttributes(6.0), {
        taintCups: 10,
        faultCups: 15,
      });
      expect(result.rawScore).toBe(60);
      expect(result.defectPenalty).toBe(80);
      expect(result.finalScore).toBe(0);
      expect(result.classification).toBe('not_specialty');
    });
  });

  describe('validateScaEvaluationInput', () => {
    it('valida uma avaliação completa válida e faz trim nas notas', () => {
      const outcome = validateScaEvaluationInput({
        attributes: DEFAULT_SCA_ATTRIBUTES,
        defects: { taintCups: 0, faultCups: 0 },
        tastingNotes: '  Chocolate amargo, caramelo e acidez cítrica.  ',
      });
      expect(outcome.ok).toBe(true);
      if (outcome.ok) {
        expect(outcome.value.tastingNotes).toBe(
          'Chocolate amargo, caramelo e acidez cítrica.'
        );
      }
    });

    it('retorna erros detalhados localizados quando há atributos ou defeitos inválidos', () => {
      const outcomeEn = validateScaEvaluationInput(
        {
          attributes: { ...DEFAULT_SCA_ATTRIBUTES, acidity: 8.1 },
          defects: { taintCups: -1, faultCups: 1.5 },
        },
        'en'
      );
      expect(outcomeEn.ok).toBe(false);
      if (!outcomeEn.ok) {
        expect(outcomeEn.errors.length).toBeGreaterThanOrEqual(3);
        expect(outcomeEn.errors[0]).toContain('Acidity must be between 6.00 and 10.00');
      }

      const outcomeEs = validateScaEvaluationInput(
        {
          attributes: { ...DEFAULT_SCA_ATTRIBUTES, body: 5.5 },
          defects: { taintCups: 0, faultCups: 0 },
        },
        'es'
      );
      expect(outcomeEs.ok).toBe(false);
      if (!outcomeEs.ok) {
        expect(outcomeEs.errors[0]).toContain('Cuerpo debe estar entre 6.00 y 10.00');
      }
    });
  });

  describe('validateCoffeeSampleInput', () => {
    it('aceita amostra completa e exige descrição customizada quando processo é outro', () => {
      const valid = validateCoffeeSampleInput({
        name: 'Sítio Baixadão Lote 04',
        roasterOrProducer: 'Torra Artesanal MG',
        originRegion: 'Carmo de Minas - Mantiqueira',
        variety: 'Bourbon Amarelo',
        process: 'cereja_descascado',
        roastLevel: 'media_clara',
        brewMethod: 'v60',
      });
      expect(valid.ok).toBe(true);

      const missingCustom = validateCoffeeSampleInput({
        name: 'Café Teste',
        roasterOrProducer: 'Produtor X',
        originRegion: 'Cerrado Mineiro',
        variety: 'Catuaí Vermelho',
        process: 'outro',
        roastLevel: 'media',
        brewMethod: 'cupping_sca',
      });
      expect(missingCustom.ok).toBe(false);
    });

    it('aceita até 4 fotos opcionais HTTPS e rejeita mais de 4 ou URLs inválidas', () => {
      const baseSample = {
        name: 'Lote Especial',
        roasterOrProducer: 'Torra Local',
        originRegion: 'Sul de Minas',
        variety: 'Catuaí',
        process: 'natural',
        roastLevel: 'media',
        brewMethod: 'v60',
      };

      const fourPhotos = validateCoffeeSampleInput({
        ...baseSample,
        photoUrls: [
          'https://i.redd.it/photo1.jpg',
          'https://i.redd.it/photo2.jpg',
          'https://i.redd.it/photo3.jpg',
          'https://i.redd.it/photo4.jpg',
        ],
      });
      expect(fourPhotos.ok).toBe(true);
      if (fourPhotos.ok) {
        expect(fourPhotos.value.photoUrls).toHaveLength(4);
      }

      const fivePhotos = validateCoffeeSampleInput(
        {
          ...baseSample,
          photoUrls: [
            'https://i.redd.it/1.jpg',
            'https://i.redd.it/2.jpg',
            'https://i.redd.it/3.jpg',
            'https://i.redd.it/4.jpg',
            'https://i.redd.it/5.jpg',
          ],
        },
        'pt-BR'
      );
      expect(fivePhotos.ok).toBe(false);
      if (!fivePhotos.ok) {
        expect(fivePhotos.errors[0]).toContain('4');
      }

      const badUrl = validateScaEvaluationInput({
        attributes: DEFAULT_SCA_ATTRIBUTES,
        defects: { taintCups: 0, faultCups: 0 },
        photoUrls: ['javascript:alert(1)'],
      });
      expect(badUrl.ok).toBe(false);
    });
  });

  describe('computeCommunityAggregate', () => {
    it('retorna agregado vazio quando não há avaliações', () => {
      const agg = computeCommunityAggregate([], 1000);
      expect(agg.totalEvaluations).toBe(0);
      expect(agg.averageFinalScore).toBeNull();
      expect(agg.classification).toBeNull();
    });

    it('calcula médias, mínimos e máximos consolidados corretamente', () => {
      const attrsA = makeAttributes(8.0);
      const attrsB = makeAttributes(9.0);
      const evalA: ScaEvaluation = {
        userId: 't2_a',
        username: 'barista_a',
        attributes: attrsA,
        defects: { taintCups: 0, faultCups: 0 },
        score: calculateScaScore(attrsA, { taintCups: 0, faultCups: 0 }),
        createdAt: 100,
        updatedAt: 100,
      };
      const evalB: ScaEvaluation = {
        userId: 't2_b',
        username: 'barista_b',
        attributes: attrsB,
        defects: { taintCups: 1, faultCups: 0 },
        score: calculateScaScore(attrsB, { taintCups: 1, faultCups: 0 }),
        createdAt: 200,
        updatedAt: 200,
      };
      // evalA final = 80, evalB final = 88 => average = 84.00 (Muito Bom)
      const agg = computeCommunityAggregate([evalA, evalB], 500);
      expect(agg.totalEvaluations).toBe(2);
      expect(agg.averageFinalScore).toBe(84);
      expect(agg.minFinalScore).toBe(80);
      expect(agg.maxFinalScore).toBe(88);
      expect(agg.classification).toBe('very_good');
      expect(agg.averageDefectPenalty).toBe(1);
      expect(agg.attributes.flavor).toEqual({ average: 8.5, min: 8, max: 9 });
    });
  });
});
