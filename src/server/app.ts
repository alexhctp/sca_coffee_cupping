import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { createCoffeeRouter, type DevvitRequestContext } from './routes/coffeeRoutes.js';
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
  redis: RedisClientLike;
  reddit: RedditClientLike;
}

export function createExpressApp(deps: ServerAppDeps): Express {
  const app = express();
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true }));

  const repository = new CoffeeRepository(deps.redis);
  const redditService = new RedditService(deps.reddit);

  app.use(
    '/api',
    createCoffeeRouter({
      getContext: deps.getContext,
      repository,
      redditService,
    })
  );

  app.use(
    '/internal',
    createInternalRouter({
      getContext: deps.getContext,
      redditService,
    })
  );

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Express Error]', err);
    res.status(500).json({ error: 'Erro interno inesperado no servidor.' });
  });

  return app;
}
