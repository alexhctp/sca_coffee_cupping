import {
  context,
  createServer,
  getServerPort,
  media,
  reddit,
  redis,
  settings,
} from '@devvit/web/server';
import { DEFAULT_LOCALE, resolveLocale, type Locale } from '../shared/i18n/index.js';
import { createExpressApp } from './app.js';
import type { MediaClientLike } from './routes/coffeeRoutes.js';
import type { RedisClientLike } from './services/coffeeRepository.js';
import type { RedditClientLike } from './services/redditService.js';

const app = createExpressApp({
  getContext: () => ({
    postId: context.postId,
    userId: context.userId,
    subredditName: context.subredditName,
  }),
  getSubredditLocale: async (): Promise<Locale> => {
    try {
      const configured = await settings.get<string | string[]>('language');
      return resolveLocale(configured, DEFAULT_LOCALE);
    } catch {
      return DEFAULT_LOCALE;
    }
  },
  redis: redis as unknown as RedisClientLike,
  reddit: reddit as unknown as RedditClientLike,
  media: media as unknown as MediaClientLike,
});

const server = createServer(app);
server.on('error', (err) => {
  console.error(`Devvit server error: ${err.stack ?? err.message}`);
});

server.listen(getServerPort());
