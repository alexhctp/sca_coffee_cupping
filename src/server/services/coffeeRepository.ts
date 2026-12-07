import {
  computeCommunityAggregate,
  createEmptyAggregate,
} from '../../shared/domain/scaCalculator.js';
import type {
  CoffeeSample,
  CommunityAggregate,
  RecentCoffeeSummary,
  ScaEvaluation,
} from '../../shared/types/sca.js';
import type { EvaluationSortOption } from '../../shared/types/api.js';

export interface RedisClientLike {
  get(key: string): Promise<string | undefined>;
  set(
    key: string,
    value: string,
    options?: { expiration?: Date }
  ): Promise<string>;
  hGet(key: string, field: string): Promise<string | undefined>;
  hSet(key: string, fieldValues: Record<string, string>): Promise<number>;
  hGetAll(key: string): Promise<Record<string, string>>;
  hDel(key: string, fields: string[]): Promise<number>;
  zAdd(
    key: string,
    ...members: Array<{ member: string; score: number }>
  ): Promise<number>;
  zRange(
    key: string,
    start: number,
    stop: number,
    options?: { reverse?: boolean; by?: 'rank' | 'score' | 'lex' }
  ): Promise<Array<{ member: string; score: number }>>;
}

const KEYS = {
  coffeeMeta: (postId: string) => `coffee:${postId}:meta`,
  coffeeEvals: (postId: string) => `coffee:${postId}:evals`,
  coffeeStats: (postId: string) => `coffee:${postId}:stats`,
  recentCoffees: () => `subreddit:coffees:recent`,
  createRateLimit: (userId: string) => `ratelimit:create_coffee:${userId}`,
};

function safeJsonParse<T>(raw: string | undefined | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function sortEvaluations(
  evaluations: readonly ScaEvaluation[],
  sort: EvaluationSortOption = 'recent'
): ScaEvaluation[] {
  const copy = [...evaluations];
  switch (sort) {
    case 'highest':
      return copy.sort(
        (a, b) =>
          b.score.finalScore - a.score.finalScore || b.updatedAt - a.updatedAt
      );
    case 'lowest':
      return copy.sort(
        (a, b) =>
          a.score.finalScore - b.score.finalScore || b.updatedAt - a.updatedAt
      );
    case 'recent':
    default:
      return copy.sort((a, b) => b.updatedAt - a.updatedAt);
  }
}

export function buildRedditPostUrl(subredditName: string, postId: string): string {
  const cleanId = postId.replace(/^t3_/, '');
  return `https://www.reddit.com/r/${encodeURIComponent(subredditName)}/comments/${encodeURIComponent(cleanId)}/`;
}

export class CoffeeRepository {
  constructor(private readonly redis: RedisClientLike) {}

  async getCoffee(postId: string): Promise<CoffeeSample | null> {
    const raw = await this.redis.get(KEYS.coffeeMeta(postId));
    return safeJsonParse<CoffeeSample>(raw);
  }

  async saveCoffee(sample: CoffeeSample): Promise<void> {
    await this.redis.set(KEYS.coffeeMeta(sample.postId), JSON.stringify(sample));
    await this.redis.zAdd(KEYS.recentCoffees(), {
      member: sample.postId,
      score: sample.createdAt,
    });
    const existingStats = await this.redis.get(KEYS.coffeeStats(sample.postId));
    if (!existingStats) {
      await this.redis.set(
        KEYS.coffeeStats(sample.postId),
        JSON.stringify(createEmptyAggregate(sample.createdAt))
      );
    }
  }

  async getUserEvaluation(
    postId: string,
    userId: string
  ): Promise<ScaEvaluation | null> {
    const raw = await this.redis.hGet(KEYS.coffeeEvals(postId), userId);
    return safeJsonParse<ScaEvaluation>(raw);
  }

  async getAllEvaluations(
    postId: string,
    sort: EvaluationSortOption = 'recent'
  ): Promise<ScaEvaluation[]> {
    const map = await this.redis.hGetAll(KEYS.coffeeEvals(postId));
    const list: ScaEvaluation[] = [];
    for (const raw of Object.values(map)) {
      const parsed = safeJsonParse<ScaEvaluation>(raw);
      if (parsed) {
        list.push(parsed);
      }
    }
    return sortEvaluations(list, sort);
  }

  async getAggregate(postId: string): Promise<CommunityAggregate> {
    const cached = safeJsonParse<CommunityAggregate>(
      await this.redis.get(KEYS.coffeeStats(postId))
    );
    if (cached) {
      return cached;
    }
    return this.recomputeAggregate(postId);
  }

  async recomputeAggregate(postId: string): Promise<CommunityAggregate> {
    const evaluations = await this.getAllEvaluations(postId, 'recent');
    const aggregate = computeCommunityAggregate(evaluations);
    await this.redis.set(
      KEYS.coffeeStats(postId),
      JSON.stringify(aggregate)
    );
    return aggregate;
  }

  async upsertEvaluation(
    postId: string,
    evaluation: ScaEvaluation
  ): Promise<{ aggregate: CommunityAggregate; evaluations: ScaEvaluation[] }> {
    await this.redis.hSet(KEYS.coffeeEvals(postId), {
      [evaluation.userId]: JSON.stringify(evaluation),
    });
    const evaluations = await this.getAllEvaluations(postId, 'recent');
    const aggregate = computeCommunityAggregate(evaluations);
    await this.redis.set(
      KEYS.coffeeStats(postId),
      JSON.stringify(aggregate)
    );
    return { aggregate, evaluations };
  }

  async deleteEvaluation(
    postId: string,
    userId: string
  ): Promise<{
    deleted: boolean;
    aggregate: CommunityAggregate;
    evaluations: ScaEvaluation[];
  }> {
    const removed = await this.redis.hDel(KEYS.coffeeEvals(postId), [userId]);
    const evaluations = await this.getAllEvaluations(postId, 'recent');
    const aggregate = computeCommunityAggregate(evaluations);
    await this.redis.set(
      KEYS.coffeeStats(postId),
      JSON.stringify(aggregate)
    );
    return { deleted: removed > 0, aggregate, evaluations };
  }

  async checkAndConsumeCreateRateLimit(
    userId: string,
    cooldownSeconds = 30
  ): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
    const key = KEYS.createRateLimit(userId);
    const existing = await this.redis.get(key);
    const now = Date.now();
    if (existing) {
      const expiresAt = Number(existing);
      if (Number.isFinite(expiresAt) && expiresAt > now) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(1, Math.ceil((expiresAt - now) / 1000)),
        };
      }
    }
    const expiresAt = now + cooldownSeconds * 1000;
    await this.redis.set(key, String(expiresAt), {
      expiration: new Date(expiresAt),
    });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  async listRecentCoffees(limit = 10): Promise<RecentCoffeeSummary[]> {
    const entries = await this.redis.zRange(KEYS.recentCoffees(), 0, limit - 1, {
      reverse: true,
      by: 'rank',
    });

    const summaries: RecentCoffeeSummary[] = [];
    for (const entry of entries) {
      const coffee = await this.getCoffee(entry.member);
      if (!coffee) continue;
      const aggregate = await this.getAggregate(coffee.postId);
      summaries.push({
        postId: coffee.postId,
        postUrl: buildRedditPostUrl(coffee.subredditName, coffee.postId),
        name: coffee.name,
        roasterOrProducer: coffee.roasterOrProducer,
        originRegion: coffee.originRegion,
        process: coffee.process,
        ...(coffee.processCustom ? { processCustom: coffee.processCustom } : {}),
        ...(coffee.photoUrls && coffee.photoUrls.length > 0
          ? {
              coverPhotoUrl: coffee.photoUrls[0],
              photoCount: coffee.photoUrls.length,
            }
          : {}),
        totalEvaluations: aggregate.totalEvaluations,
        averageFinalScore: aggregate.averageFinalScore,
        classification: aggregate.classification,
        classificationLabel: aggregate.classificationLabel,
        createdAt: coffee.createdAt,
      });
    }
    return summaries;
  }
}
