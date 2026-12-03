import { Router, type Request, type Response } from 'express';
import {
  DEFAULT_LOCALE,
  getTranslations,
  type Locale,
} from '../../shared/i18n/index.js';
import type { DevvitRequestContext } from './coffeeRoutes.js';
import type { RedditService } from '../services/redditService.js';

export interface InternalRoutesDeps {
  getContext: () => DevvitRequestContext;
  getSubredditLocale?: () => Promise<Locale>;
  redditService: RedditService;
}

export function createInternalRouter(deps: InternalRoutesDeps): Router {
  const router = Router();
  const resolveSubredditLocale =
    deps.getSubredditLocale ?? (async () => DEFAULT_LOCALE);

  router.post('/on-app-install', async (_req: Request, res: Response) => {
    const locale = await resolveSubredditLocale();
    const t = getTranslations(locale).server.internal;
    try {
      const { subredditName } = deps.getContext();
      if (!subredditName) {
        res.status(400).json({ status: 'error', message: t.missingSubredditName });
        return;
      }
      const post = await deps.redditService.createHubPost(subredditName, locale);
      res.json({
        status: 'success',
        message: t.installPostCreated(subredditName, post.postId),
      });
    } catch (error) {
      console.error('[POST /internal/on-app-install] Error:', error);
      res.status(500).json({
        status: 'error',
        message: t.installPostFailed,
      });
    }
  });

  router.post('/menu/post-create', async (_req: Request, res: Response) => {
    const locale = await resolveSubredditLocale();
    const t = getTranslations(locale).server.internal;
    try {
      const { subredditName } = deps.getContext();
      if (!subredditName) {
        res.status(400).json({
          showToast: { text: t.menuSubredditMissing },
        });
        return;
      }

      const post = await deps.redditService.createHubPost(subredditName, locale);
      res.json({
        navigateTo: post.postUrl,
      });
    } catch (error) {
      console.error('[POST /internal/menu/post-create] Error:', error);
      res.status(500).json({
        showToast: { text: t.menuPostCreateFailed },
      });
    }
  });

  return router;
}
