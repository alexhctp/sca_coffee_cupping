import {
  context,
  createServer,
  getServerPort,
  reddit,
  redis,
} from '@devvit/web/server';
import { createExpressApp } from './app.js';
import type { RedisClientLike } from './services/coffeeRepository.js';
import type { RedditClientLike } from './services/redditService.js';

const app = createExpressApp({
  getContext: () => ({
    postId: context.postId,
    userId: context.userId,
    subredditName: context.subredditName,
  }),
  redis: redis as unknown as RedisClientLike,
  reddit: reddit as unknown as RedditClientLike,
});

const server = createServer(app);
server.on('error', (err) => {
  console.error(`Devvit server error: ${err.stack ?? err.message}`);
});

server.listen(getServerPort());
