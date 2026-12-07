import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createExpressApp } from '../app.js';
import type {
  DevvitRequestContext,
  MediaClientLike,
} from '../routes/coffeeRoutes.js';
import type { RedisClientLike } from '../services/coffeeRepository.js';
import type {
  RedditClientLike,
  SubmitCustomPostParams,
} from '../services/redditService.js';
import { DEFAULT_SCA_ATTRIBUTES } from '../../shared/types/sca.js';
import type { Locale } from '../../shared/i18n/index.js';
import type {
  ApiErrorResponse,
  CreateCoffeeResponse,
  DeleteEvaluationResponse,
  InitResponse,
  ListEvaluationsResponse,
  UploadPhotoResponse,
  UpsertEvaluationResponse,
} from '../../shared/types/api.js';

class InMemoryRedis implements RedisClientLike {
  private readonly strings = new Map<string, string>();
  private readonly hashes = new Map<string, Map<string, string>>();
  private readonly zsets = new Map<string, Map<string, number>>();

  async get(key: string): Promise<string | undefined> {
    return this.strings.get(key);
  }

  async set(key: string, value: string): Promise<string> {
    this.strings.set(key, value);
    return 'OK';
  }

  async hGet(key: string, field: string): Promise<string | undefined> {
    return this.hashes.get(key)?.get(field);
  }

  async hSet(key: string, fieldValues: Record<string, string>): Promise<number> {
    let map = this.hashes.get(key);
    if (!map) {
      map = new Map<string, string>();
      this.hashes.set(key, map);
    }
    let added = 0;
    for (const [k, v] of Object.entries(fieldValues)) {
      if (!map.has(k)) added++;
      map.set(k, v);
    }
    return added;
  }

  async hGetAll(key: string): Promise<Record<string, string>> {
    const map = this.hashes.get(key);
    if (!map) return {};
    return Object.fromEntries(map.entries());
  }

  async hDel(key: string, fields: string[]): Promise<number> {
    const map = this.hashes.get(key);
    if (!map) return 0;
    let deleted = 0;
    for (const field of fields) {
      if (map.delete(field)) deleted++;
    }
    return deleted;
  }

  async zAdd(
    key: string,
    ...members: Array<{ member: string; score: number }>
  ): Promise<number> {
    let zset = this.zsets.get(key);
    if (!zset) {
      zset = new Map<string, number>();
      this.zsets.set(key, zset);
    }
    let added = 0;
    for (const { member, score } of members) {
      if (!zset.has(member)) added++;
      zset.set(member, score);
    }
    return added;
  }

  async zRange(
    key: string,
    start: number,
    stop: number,
    options?: { reverse?: boolean }
  ): Promise<Array<{ member: string; score: number }>> {
    const zset = this.zsets.get(key);
    if (!zset) return [];
    const sorted = [...zset.entries()]
      .map(([member, score]) => ({ member, score }))
      .sort((a, b) => (options?.reverse ? b.score - a.score : a.score - b.score));
    return sorted.slice(start, stop + 1);
  }
}

describe('Express coffeeRoutes + Redis integration', () => {
  let redis: InMemoryRedis;
  let currentCtx: DevvitRequestContext;
  let currentLocale: Locale;
  let currentUsername: string | undefined;
  let submittedPosts: SubmitCustomPostParams[];
  let failUserRunAs = false;
  let nextPostSeq = 1;
  let server: Server;
  let baseUrl: string;

  beforeEach(async () => {
    redis = new InMemoryRedis();
    submittedPosts = [];
    failUserRunAs = false;
    nextPostSeq = 1;
    currentLocale = 'en';
    currentUsername = 'barista_alex';
    currentCtx = {
      postId: 't3_hub001',
      userId: 't2_user1',
      subredditName: 'cafesespeciais',
    };

    const redditMock: RedditClientLike = {
      getCurrentUsername: async () => currentUsername,
      submitCustomPost: async (params) => {
        submittedPosts.push(params);
        if (params.runAs === 'USER' && failUserRunAs) {
          throw new Error('USER submit not permitted in playtest');
        }
        const id = `t3_coffee${nextPostSeq++}`;
        return {
          id,
          permalink: `/r/${params.subredditName}/comments/${id.replace('t3_', '')}/`,
        };
      },
    };

    let nextMediaSeq = 1;
    const mediaMock: MediaClientLike = {
      upload: async () => {
        const id = `media_${nextMediaSeq++}`;
        return {
          mediaId: id,
          mediaUrl: `https://i.redd.it/${id}.jpg`,
        };
      },
    };

    const app = createExpressApp({
      getContext: () => currentCtx,
      getSubredditLocale: async () => currentLocale,
      redis,
      reddit: redditMock,
      media: mediaMock,
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterEach(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('retorna hub vazio quando post não possui café e permite cadastrar um novo café gerando post no Reddit', async () => {
    const initRes = await fetch(`${baseUrl}/api/init`);
    expect(initRes.status).toBe(200);
    const initData = (await initRes.json()) as InitResponse;
    expect(initData.coffee).toBeNull();
    expect(initData.currentUser.username).toBe('barista_alex');

    const createRes = await fetch(`${baseUrl}/api/coffees`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        coffee: {
          name: 'Fazenda Santa Inês Microlote',
          roasterOrProducer: 'Torrefação Mantiqueira',
          originRegion: 'Carmo de Minas, MG',
          variety: 'Bourbon Amarelo',
          process: 'natural',
          roastLevel: 'media_clara',
          brewMethod: 'cupping_sca',
        },
        initialEvaluation: {
          attributes: {
            ...DEFAULT_SCA_ATTRIBUTES,
            fragranceAroma: 8.75,
            flavor: 8.75,
            sweetness: 9.0,
          },
          defects: { taintCups: 0, faultCups: 0 },
          tastingNotes: 'Mel, pêssego maduro e finalização prolongada.',
        },
      }),
    });

    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as CreateCoffeeResponse;
    expect(created.postId).toBe('t3_coffee1');
    expect(created.postedAs).toBe('USER');
    expect(submittedPosts).toHaveLength(1);
    expect(submittedPosts[0]?.userGeneratedContent?.text).toContain('Fazenda Santa Inês');

    // Abre o post recém-criado
    currentCtx = { ...currentCtx, postId: created.postId };
    const coffeeInitRes = await fetch(`${baseUrl}/api/init`);
    const coffeeInit = (await coffeeInitRes.json()) as InitResponse;
    expect(coffeeInit.coffee?.name).toBe('Fazenda Santa Inês Microlote');
    expect(coffeeInit.aggregate?.totalEvaluations).toBe(1);
    expect(coffeeInit.aggregate?.averageFinalScore).toBe(82.5);
    expect(coffeeInit.myEvaluation?.userId).toBe('t2_user1');
  });

  it('faz fallback automático para runAs APP se runAs USER falhar', async () => {
    failUserRunAs = true;
    const createRes = await fetch(`${baseUrl}/api/coffees`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        coffee: {
          name: 'Caparaó Fermentado',
          roasterOrProducer: 'Sítio Alto',
          originRegion: 'Dores do Rio Preto, ES',
          variety: 'Catuaí Amarelo',
          process: 'fermentado',
          roastLevel: 'clara',
          brewMethod: 'v60',
        },
      }),
    });

    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as CreateCoffeeResponse;
    expect(created.postedAs).toBe('APP');
    expect(submittedPosts).toHaveLength(2);
    expect(submittedPosts[1]?.runAs).toBe('APP');
  });

  it('permite 1 avaliação por userId, edição pelo próprio autor, consolidação de múltiplos usuários e exclusão', async () => {
    // Cria o café primeiro
    const createRes = await fetch(`${baseUrl}/api/coffees`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        coffee: {
          name: 'Gesha Alta Mogiana',
          roasterOrProducer: 'Café Lab',
          originRegion: 'Franca, SP',
          variety: 'Gesha',
          process: 'lavado',
          roastLevel: 'clara',
          brewMethod: 'v60',
        },
      }),
    });
    const created = (await createRes.json()) as CreateCoffeeResponse;
    currentCtx = { ...currentCtx, postId: created.postId };

    // Usuário 1 envia 80.00
    const eval1Res = await fetch(`${baseUrl}/api/coffee/evaluations/me`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        attributes: DEFAULT_SCA_ATTRIBUTES,
        defects: { taintCups: 0, faultCups: 0 },
      }),
    });
    expect(eval1Res.status).toBe(200);
    const eval1 = (await eval1Res.json()) as UpsertEvaluationResponse;
    expect(eval1.evaluation.score.finalScore).toBe(80);
    expect(eval1.aggregate.totalEvaluations).toBe(1);

    // Usuário 1 edita a própria nota para 85.00 (não deve duplicar)
    const edit1Res = await fetch(`${baseUrl}/api/coffee/evaluations/me`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        attributes: {
          fragranceAroma: 8.5,
          flavor: 8.5,
          aftertaste: 8.5,
          acidity: 8.5,
          body: 8.5,
          balance: 8.5,
          uniformity: 8.5,
          cleanCup: 8.5,
          sweetness: 8.5,
          overall: 8.5,
        },
        defects: { taintCups: 0, faultCups: 0 },
      }),
    });
    const edit1 = (await edit1Res.json()) as UpsertEvaluationResponse;
    expect(edit1.aggregate.totalEvaluations).toBe(1);
    expect(edit1.aggregate.averageFinalScore).toBe(85);
    expect(edit1.aggregate.classification).toBe('excellent');

    // Usuário 2 envia 95.00 - 4 pts (1 defeito grave) = 91.00
    currentCtx = { ...currentCtx, userId: 't2_user2' };
    currentUsername = 'qgrader_maria';
    const eval2Res = await fetch(`${baseUrl}/api/coffee/evaluations/me`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        attributes: {
          fragranceAroma: 9.5,
          flavor: 9.5,
          aftertaste: 9.5,
          acidity: 9.5,
          body: 9.5,
          balance: 9.5,
          uniformity: 9.5,
          cleanCup: 9.5,
          sweetness: 9.5,
          overall: 9.5,
        },
        defects: { taintCups: 0, faultCups: 1 },
      }),
    });
    const eval2 = (await eval2Res.json()) as UpsertEvaluationResponse;
    expect(eval2.evaluation.score.finalScore).toBe(91);
    expect(eval2.aggregate.totalEvaluations).toBe(2);
    expect(eval2.aggregate.averageFinalScore).toBe(88); // (85 + 91) / 2

    // Listagem ordenada por maior nota
    const listRes = await fetch(`${baseUrl}/api/coffee/evaluations?sort=highest`);
    const listData = (await listRes.json()) as ListEvaluationsResponse;
    expect(listData.total).toBe(2);
    expect(listData.evaluations[0]?.username).toBe('qgrader_maria');

    // Usuário 2 remove sua avaliação
    const delRes = await fetch(`${baseUrl}/api/coffee/evaluations/me`, {
      method: 'DELETE',
    });
    const delData = (await delRes.json()) as DeleteEvaluationResponse;
    expect(delData.deleted).toBe(true);
    expect(delData.aggregate.totalEvaluations).toBe(1);
    expect(delData.aggregate.averageFinalScore).toBe(85);
  });

  it('bloqueia submissão de usuário não autenticado com 401 e payload inválido com 400', async () => {
    currentCtx = { postId: 't3_hub001', subredditName: 'cafesespeciais' };
    const unauthRes = await fetch(`${baseUrl}/api/coffee/evaluations/me`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        attributes: DEFAULT_SCA_ATTRIBUTES,
        defects: { taintCups: 0, faultCups: 0 },
      }),
    });
    expect(unauthRes.status).toBe(401);

    currentCtx = { ...currentCtx, userId: 't2_user1' };
    const invalidCoffeeRes = await fetch(`${baseUrl}/api/coffees`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ coffee: { name: 'A' } }),
    });
    expect(invalidCoffeeRes.status).toBe(400);
  });

  it('respeita o idioma configurado do subreddit nos posts e X-App-Locale nos erros da API', async () => {
    currentLocale = 'es';
    const initRes = await fetch(`${baseUrl}/api/init`);
    const initData = (await initRes.json()) as InitResponse;
    expect(initData.defaultLocale).toBe('es');

    // Erro de validação deve usar o cabeçalho X-App-Locale (pt-BR)
    const errRes = await fetch(`${baseUrl}/api/coffees`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-App-Locale': 'pt-BR',
      },
      body: JSON.stringify({ coffee: { name: 'A' } }),
    });
    expect(errRes.status).toBe(400);
    const errBody = (await errRes.json()) as ApiErrorResponse;
    expect(errBody.error).toBe('Os metadados do café são inválidos.');

    // Post criado no subreddit deve usar o idioma do subreddit (es), mesmo com X-App-Locale diferente
    const createRes = await fetch(`${baseUrl}/api/coffees`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-App-Locale': 'en',
      },
      body: JSON.stringify({
        coffee: {
          name: 'Finca La Pradera',
          roasterOrProducer: 'Tostadores Andinos',
          originRegion: 'Huila, Colombia',
          variety: 'Pink Bourbon',
          process: 'lavado',
          roastLevel: 'media_clara',
          brewMethod: 'v60',
        },
      }),
    });
    expect(createRes.status).toBe(201);
    expect(submittedPosts[0]?.title).toContain('| Catación SCA');
    expect(submittedPosts[0]?.userGeneratedContent?.text).toContain('Tueste: Medio-Claro');

    // Rota interna /internal/menu/post-create usa o idioma do subreddit (pt-BR)
    currentLocale = 'pt-BR';
    const menuRes = await fetch(`${baseUrl}/internal/menu/post-create`, {
      method: 'POST',
    });
    expect(menuRes.status).toBe(200);
    expect(submittedPosts[1]?.title).toContain('Avaliação Sensorial SCA');
  });

  it('permite upload de foto via /api/media/upload e persiste até 4 fotos opcionais em cafés e avaliações', async () => {
    const uploadRes = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      }),
    });
    expect(uploadRes.status).toBe(201);
    const uploaded = (await uploadRes.json()) as UploadPhotoResponse;
    expect(uploaded.mediaUrl).toBe('https://i.redd.it/media_1.jpg');

    const badUpload = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: 'data:text/plain;base64,SGVsbG8=' }),
    });
    expect(badUpload.status).toBe(400);

    const createRes = await fetch(`${baseUrl}/api/coffees`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        coffee: {
          name: 'Café com Fotos',
          roasterOrProducer: 'Torrefação Sul',
          originRegion: 'Mantiqueira',
          variety: 'Bourbon',
          process: 'natural',
          roastLevel: 'media_clara',
          brewMethod: 'v60',
          photoUrls: [uploaded.mediaUrl, 'https://i.redd.it/media_2.jpg'],
        },
      }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as CreateCoffeeResponse;
    expect(created.coffee.photoUrls).toEqual([
      'https://i.redd.it/media_1.jpg',
      'https://i.redd.it/media_2.jpg',
    ]);

    // Recent coffees inclui coverPhotoUrl
    const recentRes = await fetch(`${baseUrl}/api/coffees/recent`);
    const recentBody = (await recentRes.json()) as {
      coffees: Array<{ coverPhotoUrl?: string; photoCount?: number }>;
    };
    expect(recentBody.coffees[0]?.coverPhotoUrl).toBe('https://i.redd.it/media_1.jpg');
    expect(recentBody.coffees[0]?.photoCount).toBe(2);

    // Avaliação com fotos opcionais
    currentCtx = { ...currentCtx, postId: created.postId };
    const evalRes = await fetch(`${baseUrl}/api/coffee/evaluations/me`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        attributes: DEFAULT_SCA_ATTRIBUTES,
        defects: { taintCups: 0, faultCups: 0 },
        photoUrls: ['https://i.redd.it/eval_photo_1.jpg'],
      }),
    });
    expect(evalRes.status).toBe(200);
    const savedEval = (await evalRes.json()) as UpsertEvaluationResponse;
    expect(savedEval.evaluation.photoUrls).toEqual([
      'https://i.redd.it/eval_photo_1.jpg',
    ]);
  });
});
