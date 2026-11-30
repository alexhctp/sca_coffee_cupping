import { Router, type Request, type Response } from 'express';
import type { DevvitRequestContext } from './coffeeRoutes.js';
import type { RedditService } from '../services/redditService.js';

export interface InternalRoutesDeps {
  getContext: () => DevvitRequestContext;
  redditService: RedditService;
}

export function createInternalRouter(deps: InternalRoutesDeps): Router {
  const router = Router();

  router.post('/on-app-install', async (_req: Request, res: Response) => {
    try {
      const { subredditName } = deps.getContext();
      if (!subredditName) {
        res.status(400).json({ status: 'error', message: 'subredditName ausente.' });
        return;
      }
      const post = await deps.redditService.createHubPost(subredditName);
      res.json({
        status: 'success',
        message: `Post inicial SCA criado em r/${subredditName} (${post.postId}).`,
      });
    } catch (error) {
      console.error('[POST /internal/on-app-install] Erro:', error);
      res.status(500).json({
        status: 'error',
        message: 'Não foi possível criar o post inicial de instalação.',
      });
    }
  });

  router.post('/menu/post-create', async (_req: Request, res: Response) => {
    try {
      const { subredditName } = deps.getContext();
      if (!subredditName) {
        res.status(400).json({
          showToast: { text: 'Não foi possível identificar o subreddit.' },
        });
        return;
      }

      const post = await deps.redditService.createHubPost(subredditName);
      res.json({
        navigateTo: post.postUrl,
      });
    } catch (error) {
      console.error('[POST /internal/menu/post-create] Erro:', error);
      res.status(500).json({
        showToast: { text: 'Erro ao criar post interativo SCA.' },
      });
    }
  });

  return router;
}
