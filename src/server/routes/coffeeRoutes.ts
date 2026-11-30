import { Router, type Request, type Response } from 'express';
import {
  calculateScaScore,
  validateCoffeeSampleInput,
  validateScaEvaluationInput,
} from '../../shared/domain/scaCalculator.js';
import type {
  ApiErrorResponse,
  CreateCoffeeResponse,
  DeleteEvaluationResponse,
  EvaluationSortOption,
  InitResponse,
  ListEvaluationsResponse,
  RecentCoffeesResponse,
  UpsertEvaluationResponse,
} from '../../shared/types/api.js';
import type { CoffeeSample, ScaEvaluation } from '../../shared/types/sca.js';
import type { CoffeeRepository } from '../services/coffeeRepository.js';
import type { RedditService } from '../services/redditService.js';

export interface DevvitRequestContext {
  postId?: string;
  userId?: string;
  subredditName?: string;
}

export interface CoffeeRoutesDeps {
  getContext: () => DevvitRequestContext;
  repository: CoffeeRepository;
  redditService: RedditService;
}

function parseSortParam(raw: unknown): EvaluationSortOption {
  if (raw === 'highest' || raw === 'lowest' || raw === 'recent') {
    return raw;
  }
  return 'recent';
}

function parsePositiveInt(raw: unknown, fallback: number, max: number): number {
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 1) {
    return fallback;
  }
  return Math.min(num, max);
}

function sendError(
  res: Response,
  status: number,
  error: string,
  details?: string[]
): void {
  const body: ApiErrorResponse = details ? { error, details } : { error };
  res.status(status).json(body);
}

export function createCoffeeRouter(deps: CoffeeRoutesDeps): Router {
  const router = Router();

  router.get('/init', async (_req: Request, res: Response) => {
    try {
      const ctx = deps.getContext();
      if (!ctx.postId) {
        sendError(res, 400, 'Contexto do post (postId) não encontrado.');
        return;
      }

      const username = ctx.userId
        ? await deps.redditService.getCurrentUsernameSafe()
        : null;
      const coffee = await deps.repository.getCoffee(ctx.postId);

      if (!coffee) {
        const recentCoffees = await deps.repository.listRecentCoffees(12);
        const payload: InitResponse = {
          postId: ctx.postId,
          subredditName: ctx.subredditName ?? '',
          currentUser: {
            userId: ctx.userId ?? null,
            username,
            isAuthenticated: Boolean(ctx.userId),
          },
          coffee: null,
          aggregate: null,
          myEvaluation: null,
          evaluations: [],
          recentCoffees,
        };
        res.json(payload);
        return;
      }

      const [aggregate, evaluations, myEvaluation] = await Promise.all([
        deps.repository.getAggregate(ctx.postId),
        deps.repository.getAllEvaluations(ctx.postId, 'recent'),
        ctx.userId
          ? deps.repository.getUserEvaluation(ctx.postId, ctx.userId)
          : Promise.resolve(null),
      ]);

      const payload: InitResponse = {
        postId: ctx.postId,
        subredditName: ctx.subredditName ?? coffee.subredditName,
        currentUser: {
          userId: ctx.userId ?? null,
          username,
          isAuthenticated: Boolean(ctx.userId),
        },
        coffee,
        aggregate,
        myEvaluation,
        evaluations,
        recentCoffees: [],
      };
      res.json(payload);
    } catch (error) {
      console.error('[GET /api/init] Erro:', error);
      sendError(res, 500, 'Falha ao carregar os dados da avaliação SCA.');
    }
  });

  router.put('/coffee/evaluations/me', async (req: Request, res: Response) => {
    try {
      const ctx = deps.getContext();
      if (!ctx.postId) {
        sendError(res, 400, 'Contexto do post (postId) não encontrado.');
        return;
      }
      if (!ctx.userId) {
        sendError(
          res,
          401,
          'Você precisa estar conectado no Reddit para enviar sua avaliação SCA.'
        );
        return;
      }

      const coffee = await deps.repository.getCoffee(ctx.postId);
      if (!coffee) {
        sendError(
          res,
          404,
          'Este post ainda não possui um café cadastrado para avaliação.'
        );
        return;
      }

      const validation = validateScaEvaluationInput(req.body);
      if (!validation.ok) {
        sendError(
          res,
          400,
          'Os dados da avaliação SCA são inválidos.',
          validation.errors
        );
        return;
      }

      const [existing, username] = await Promise.all([
        deps.repository.getUserEvaluation(ctx.postId, ctx.userId),
        deps.redditService.getCurrentUsernameSafe(),
      ]);

      const now = Date.now();
      const score = calculateScaScore(
        validation.value.attributes,
        validation.value.defects
      );

      const evaluation: ScaEvaluation = {
        userId: ctx.userId,
        username: username ?? existing?.username ?? 'usuario_reddit',
        attributes: validation.value.attributes,
        defects: validation.value.defects,
        ...(validation.value.tastingNotes
          ? { tastingNotes: validation.value.tastingNotes }
          : {}),
        score,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };

      const { aggregate, evaluations } = await deps.repository.upsertEvaluation(
        ctx.postId,
        evaluation
      );

      const payload: UpsertEvaluationResponse = {
        evaluation,
        aggregate,
        evaluations,
      };
      res.json(payload);
    } catch (error) {
      console.error('[PUT /api/coffee/evaluations/me] Erro:', error);
      sendError(res, 500, 'Falha ao salvar sua avaliação SCA.');
    }
  });

  router.delete(
    '/coffee/evaluations/me',
    async (_req: Request, res: Response) => {
      try {
        const ctx = deps.getContext();
        if (!ctx.postId) {
          sendError(res, 400, 'Contexto do post (postId) não encontrado.');
          return;
        }
        if (!ctx.userId) {
          sendError(
            res,
            401,
            'Você precisa estar conectado no Reddit para remover sua avaliação.'
          );
          return;
        }

        const coffee = await deps.repository.getCoffee(ctx.postId);
        if (!coffee) {
          sendError(res, 404, 'Café não encontrado para este post.');
          return;
        }

        const result = await deps.repository.deleteEvaluation(
          ctx.postId,
          ctx.userId
        );

        const payload: DeleteEvaluationResponse = result;
        res.json(payload);
      } catch (error) {
        console.error('[DELETE /api/coffee/evaluations/me] Erro:', error);
        sendError(res, 500, 'Falha ao remover sua avaliação SCA.');
      }
    }
  );

  router.get('/coffee/evaluations', async (req: Request, res: Response) => {
    try {
      const ctx = deps.getContext();
      if (!ctx.postId) {
        sendError(res, 400, 'Contexto do post (postId) não encontrado.');
        return;
      }

      const sort = parseSortParam(req.query.sort);
      const page = parsePositiveInt(req.query.page, 1, 100);
      const limit = parsePositiveInt(req.query.limit, 20, 50);

      const all = await deps.repository.getAllEvaluations(ctx.postId, sort);
      const start = (page - 1) * limit;
      const paged = all.slice(start, start + limit);

      const payload: ListEvaluationsResponse = {
        evaluations: paged,
        total: all.length,
        page,
        limit,
        sort,
      };
      res.json(payload);
    } catch (error) {
      console.error('[GET /api/coffee/evaluations] Erro:', error);
      sendError(res, 500, 'Falha ao listar avaliações da comunidade.');
    }
  });

  router.post('/coffees', async (req: Request, res: Response) => {
    try {
      const ctx = deps.getContext();
      if (!ctx.subredditName) {
        sendError(res, 400, 'Contexto do subreddit não encontrado.');
        return;
      }
      if (!ctx.userId) {
        sendError(
          res,
          401,
          'Você precisa estar conectado no Reddit para cadastrar um novo café.'
        );
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const coffeeValidation = validateCoffeeSampleInput(body.coffee);
      if (!coffeeValidation.ok) {
        sendError(
          res,
          400,
          'Os metadados do café são inválidos.',
          coffeeValidation.errors
        );
        return;
      }

      let initialEvalInput:
        | ReturnType<typeof validateScaEvaluationInput>
        | undefined;
      if (body.initialEvaluation !== undefined && body.initialEvaluation !== null) {
        initialEvalInput = validateScaEvaluationInput(body.initialEvaluation);
        if (!initialEvalInput.ok) {
          sendError(
            res,
            400,
            'A avaliação inicial fornecida é inválida.',
            initialEvalInput.errors
          );
          return;
        }
      }

      const rateLimit = await deps.repository.checkAndConsumeCreateRateLimit(
        ctx.userId
      );
      if (!rateLimit.allowed) {
        sendError(
          res,
          429,
          `Aguarde ${rateLimit.retryAfterSeconds}s antes de cadastrar outro café.`
        );
        return;
      }

      const username =
        (await deps.redditService.getCurrentUsernameSafe()) ?? 'usuario_reddit';

      const createdPost = await deps.redditService.createCoffeePost({
        subredditName: ctx.subredditName,
        sample: coffeeValidation.value,
        authorUsername: username,
      });

      const now = Date.now();
      const coffee: CoffeeSample = {
        ...coffeeValidation.value,
        postId: createdPost.postId,
        subredditName: ctx.subredditName,
        createdByUserId: ctx.userId,
        createdByUsername: username,
        createdAt: now,
      };

      await deps.repository.saveCoffee(coffee);

      if (initialEvalInput && initialEvalInput.ok) {
        const evalScore = calculateScaScore(
          initialEvalInput.value.attributes,
          initialEvalInput.value.defects
        );
        const evaluation: ScaEvaluation = {
          userId: ctx.userId,
          username,
          attributes: initialEvalInput.value.attributes,
          defects: initialEvalInput.value.defects,
          ...(initialEvalInput.value.tastingNotes
            ? { tastingNotes: initialEvalInput.value.tastingNotes }
            : {}),
          score: evalScore,
          createdAt: now,
          updatedAt: now,
        };
        await deps.repository.upsertEvaluation(createdPost.postId, evaluation);
      }

      const payload: CreateCoffeeResponse = {
        postId: createdPost.postId,
        postUrl: createdPost.postUrl,
        coffee,
        postedAs: createdPost.postedAs,
      };
      res.status(201).json(payload);
    } catch (error) {
      console.error('[POST /api/coffees] Erro:', error);
      sendError(res, 500, 'Falha ao cadastrar o novo café no subreddit.');
    }
  });

  router.get('/coffees/recent', async (req: Request, res: Response) => {
    try {
      const limit = parsePositiveInt(req.query.limit, 12, 30);
      const coffees = await deps.repository.listRecentCoffees(limit);
      const payload: RecentCoffeesResponse = { coffees };
      res.json(payload);
    } catch (error) {
      console.error('[GET /api/coffees/recent] Erro:', error);
      sendError(res, 500, 'Falha ao listar cafés recentes da comunidade.');
    }
  });

  return router;
}
