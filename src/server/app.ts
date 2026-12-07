import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import {
  DEFAULT_LOCALE,
  getTranslations,
  resolveLocale,
  type Locale,
} from '../shared/i18n/index.js';
import {
  createCoffeeRouter,
  type DevvitRequestContext,
  type MediaClientLike,
} from './routes/coffeeRoutes.js';
import { createInternalRouter } from './routes/internalRoutes.js';
import {
  CoffeeRepository,
  type RedisClientLike,
} from './services/coffeeRepository.js';
import {
  RedditService,
  type RedditClientLike,
} from './services/redditService.js';

export interface ServerAppDeps {
  getContext: () => DevvitRequestContext;
  getSubredditLocale?: () => Promise<Locale>;
  redis: RedisClientLike;
  reddit: RedditClientLike;
  media?: MediaClientLike;
}

export function createExpressApp(deps: ServerAppDeps): Express {
  const app = express();
  app.use(express.json({ limit: '6mb' }));
  app.use(express.urlencoded({ extended: true }));

  const repository = new CoffeeRepository(deps.redis);
  const redditService = new RedditService(deps.reddit);
  const getSubredditLocale =
    deps.getSubredditLocale ?? (async () => DEFAULT_LOCALE);

  app.use(
    '/api',
    createCoffeeRouter({
      getContext: deps.getContext,
      getSubredditLocale,
      repository,
      redditService,
      ...(deps.media ? { media: deps.media } : {}),
    })
  );

  app.use(
    '/internal',
    createInternalRouter({
      getContext: deps.getContext,
      getSubredditLocale,
      redditService,
    })
  );

  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    console.error('[Express Error]', err);
    const locale = resolveLocale(req.header('x-app-locale'), DEFAULT_LOCALE);
    res.status(500).json({ error: getTranslations(locale).server.unexpectedError });
  });

  return app;
}
