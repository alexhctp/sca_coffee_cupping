import { Router, type Request, type Response } from 'express';
import {
  calculateScaScore,
  validateCoffeeSampleInput,
  validateScaEvaluationInput,
} from '../../shared/domain/scaCalculator.js';
import {
  DEFAULT_LOCALE,
  getTranslations,
  resolveLocale,
  type Locale,
} from '../../shared/i18n/index.js';
import type {
  ApiErrorResponse,
  CreateCoffeeResponse,
  DeleteEvaluationResponse,
  EvaluationSortOption,
  InitResponse,
  ListEvaluationsResponse,
  RecentCoffeesResponse,
  UploadPhotoResponse,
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

export interface MediaClientLike {
  upload(opts: { url: string; type: 'image' | 'gif' | 'video' }): Promise<{
    mediaId: string;
    mediaUrl: string;
  }>;
}

export interface CoffeeRoutesDeps {
  getContext: () => DevvitRequestContext;
  getSubredditLocale?: () => Promise<Locale>;
  repository: CoffeeRepository;
  redditService: RedditService;
  media?: MediaClientLike;
}

const IMAGE_DATA_URL_RE =
  /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\s]+$/;
const MAX_BASE64_DATA_URL_LENGTH = 5_600_000; // ~4 MB binary image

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
  const resolveSubredditLocale =
    deps.getSubredditLocale ?? (async () => DEFAULT_LOCALE);

  async function resolveRequestLocales(req: Request): Promise<{
    subredditLocale: Locale;
    requestLocale: Locale;
  }> {
    const subredditLocale = await resolveSubredditLocale();
    const headerLocale = req.header('x-app-locale');
    const requestLocale = headerLocale
      ? resolveLocale(headerLocale, subredditLocale)
      : subredditLocale;
    return { subredditLocale, requestLocale };
  }

  router.get('/init', async (req: Request, res: Response) => {
    const { subredditLocale, requestLocale } = await resolveRequestLocales(req);
    const t = getTranslations(requestLocale).server;
    try {
      const ctx = deps.getContext();
      if (!ctx.postId) {
        sendError(res, 400, t.missingPostId);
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
          defaultLocale: subredditLocale,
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
        defaultLocale: subredditLocale,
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
      console.error('[GET /api/init] Error:', error);
      sendError(res, 500, t.loadInitFailed);
    }
  });

  router.put('/coffee/evaluations/me', async (req: Request, res: Response) => {
    const { requestLocale } = await resolveRequestLocales(req);
    const t = getTranslations(requestLocale).server;
    try {
      const ctx = deps.getContext();
      if (!ctx.postId) {
        sendError(res, 400, t.missingPostId);
        return;
      }
      if (!ctx.userId) {
        sendError(res, 401, t.authRequiredEvaluate);
        return;
      }

      const coffee = await deps.repository.getCoffee(ctx.postId);
      if (!coffee) {
        sendError(res, 404, t.coffeeNotFoundForPost);
        return;
      }

      const validation = validateScaEvaluationInput(req.body, requestLocale);
      if (!validation.ok) {
        sendError(res, 400, t.invalidEvaluationData, validation.errors);
        return;
      }

      const [existing, username] = await Promise.all([
        deps.repository.getUserEvaluation(ctx.postId, ctx.userId),
        deps.redditService.getCurrentUsernameSafe(),
      ]);

      const now = Date.now();
      const score = calculateScaScore(
        validation.value.attributes,
        validation.value.defects,
        requestLocale
      );

      const evaluation: ScaEvaluation = {
        userId: ctx.userId,
        username: username ?? existing?.username ?? t.defaultRedditUsername,
        attributes: validation.value.attributes,
        defects: validation.value.defects,
        ...(validation.value.tastingNotes
          ? { tastingNotes: validation.value.tastingNotes }
          : {}),
        ...(validation.value.photoUrls
          ? { photoUrls: validation.value.photoUrls }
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
      console.error('[PUT /api/coffee/evaluations/me] Error:', error);
      sendError(res, 500, t.saveEvaluationFailed);
    }
  });

  router.delete(
    '/coffee/evaluations/me',
    async (req: Request, res: Response) => {
      const { requestLocale } = await resolveRequestLocales(req);
      const t = getTranslations(requestLocale).server;
      try {
        const ctx = deps.getContext();
        if (!ctx.postId) {
          sendError(res, 400, t.missingPostId);
          return;
        }
        if (!ctx.userId) {
          sendError(res, 401, t.authRequiredDelete);
          return;
        }

        const coffee = await deps.repository.getCoffee(ctx.postId);
        if (!coffee) {
          sendError(res, 404, t.coffeeNotFound);
          return;
        }

        const result = await deps.repository.deleteEvaluation(
          ctx.postId,
          ctx.userId
        );

        const payload: DeleteEvaluationResponse = result;
        res.json(payload);
      } catch (error) {
        console.error('[DELETE /api/coffee/evaluations/me] Error:', error);
        sendError(res, 500, t.deleteEvaluationFailed);
      }
    }
  );

  router.get('/coffee/evaluations', async (req: Request, res: Response) => {
    const { requestLocale } = await resolveRequestLocales(req);
    const t = getTranslations(requestLocale).server;
    try {
      const ctx = deps.getContext();
      if (!ctx.postId) {
        sendError(res, 400, t.missingPostId);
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
      console.error('[GET /api/coffee/evaluations] Error:', error);
      sendError(res, 500, t.listEvaluationsFailed);
    }
  });

  router.post('/coffees', async (req: Request, res: Response) => {
    const { subredditLocale, requestLocale } = await resolveRequestLocales(req);
    const t = getTranslations(requestLocale).server;
    try {
      const ctx = deps.getContext();
      if (!ctx.subredditName) {
        sendError(res, 400, t.missingSubreddit);
        return;
      }
      if (!ctx.userId) {
        sendError(res, 401, t.authRequiredCreateCoffee);
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const coffeeValidation = validateCoffeeSampleInput(body.coffee, requestLocale);
      if (!coffeeValidation.ok) {
        sendError(res, 400, t.invalidCoffeeMetadata, coffeeValidation.errors);
        return;
      }

      let initialEvalInput:
        | ReturnType<typeof validateScaEvaluationInput>
        | undefined;
      if (body.initialEvaluation !== undefined && body.initialEvaluation !== null) {
        initialEvalInput = validateScaEvaluationInput(
          body.initialEvaluation,
          requestLocale
        );
        if (!initialEvalInput.ok) {
          sendError(
            res,
            400,
            t.invalidInitialEvaluation,
            initialEvalInput.errors
          );
          return;
        }
      }

      const rateLimit = await deps.repository.checkAndConsumeCreateRateLimit(
        ctx.userId
      );
      if (!rateLimit.allowed) {
        sendError(res, 429, t.createRateLimit(rateLimit.retryAfterSeconds));
        return;
      }

      const username =
        (await deps.redditService.getCurrentUsernameSafe()) ??
        t.defaultRedditUsername;

      const createdPost = await deps.redditService.createCoffeePost({
        subredditName: ctx.subredditName,
        sample: coffeeValidation.value,
        authorUsername: username,
        locale: subredditLocale,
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
          initialEvalInput.value.defects,
          subredditLocale
        );
        const evaluation: ScaEvaluation = {
          userId: ctx.userId,
          username,
          attributes: initialEvalInput.value.attributes,
          defects: initialEvalInput.value.defects,
          ...(initialEvalInput.value.tastingNotes
            ? { tastingNotes: initialEvalInput.value.tastingNotes }
            : {}),
          ...(initialEvalInput.value.photoUrls
            ? { photoUrls: initialEvalInput.value.photoUrls }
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
      console.error('[POST /api/coffees] Error:', error);
      sendError(res, 500, t.createCoffeeFailed);
    }
  });

  router.post('/media/upload', async (req: Request, res: Response) => {
    const { requestLocale } = await resolveRequestLocales(req);
    const t = getTranslations(requestLocale).server;
    try {
      const ctx = deps.getContext();
      if (!ctx.userId) {
        sendError(res, 401, t.authRequiredUploadPhoto);
        return;
      }
      if (!deps.media) {
        sendError(res, 500, t.uploadPhotoFailed);
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const rawDataUrl = body.dataUrl;
      if (typeof rawDataUrl !== 'string') {
        sendError(res, 400, t.invalidPhotoData);
        return;
      }
      const trimmed = rawDataUrl.trim();
      if (trimmed.length > MAX_BASE64_DATA_URL_LENGTH) {
        sendError(res, 413, t.photoTooLarge);
        return;
      }
      if (!IMAGE_DATA_URL_RE.test(trimmed)) {
        sendError(res, 400, t.invalidPhotoData);
        return;
      }

      const uploaded = await deps.media.upload({
        url: trimmed,
        type: 'image',
      });
      const payload: UploadPhotoResponse = {
        mediaId: uploaded.mediaId,
        mediaUrl: uploaded.mediaUrl,
      };
      res.status(201).json(payload);
    } catch (error) {
      console.error('[POST /api/media/upload] Error:', error);
      sendError(res, 500, t.uploadPhotoFailed);
    }
  });

  router.get('/coffees/recent', async (req: Request, res: Response) => {
    const { requestLocale } = await resolveRequestLocales(req);
    const t = getTranslations(requestLocale).server;
    try {
      const limit = parsePositiveInt(req.query.limit, 12, 30);
      const coffees = await deps.repository.listRecentCoffees(limit);
      const payload: RecentCoffeesResponse = { coffees };
      res.json(payload);
    } catch (error) {
      console.error('[GET /api/coffees/recent] Error:', error);
      sendError(res, 500, t.listRecentCoffeesFailed);
    }
  });

  return router;
}
