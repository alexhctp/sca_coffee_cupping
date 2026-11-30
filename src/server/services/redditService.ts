import {
  getBrewMethodLabel,
  getProcessLabel,
  getRoastLevelLabel,
  type CoffeeSampleInput,
} from '../../shared/types/sca.js';
import { buildRedditPostUrl } from './coffeeRepository.js';

export interface SubmittedPostLike {
  id: string;
  permalink?: string;
  url?: string;
}

export interface SubmitCustomPostParams {
  subredditName: string;
  title: string;
  entry?: string;
  runAs?: 'USER' | 'APP';
  userGeneratedContent?: {
    text: string;
  };
  postData?: Record<string, unknown>;
}

export interface RedditClientLike {
  getCurrentUsername(): Promise<string | undefined>;
  submitCustomPost(params: SubmitCustomPostParams): Promise<SubmittedPostLike>;
}

function resolvePostUrl(subredditName: string, post: SubmittedPostLike): string {
  if (post.permalink) {
    return post.permalink.startsWith('http')
      ? post.permalink
      : `https://www.reddit.com${post.permalink}`;
  }
  if (post.url && post.url.startsWith('http')) {
    return post.url;
  }
  return buildRedditPostUrl(subredditName, post.id);
}

export function buildCoffeePostTitle(sample: CoffeeSampleInput): string {
  const base = `☕ ${sample.name} — ${sample.roasterOrProducer} | Avaliação SCA`;
  return base.length <= 290 ? base : `${base.slice(0, 287)}...`;
}

export function buildCoffeeUgcText(
  sample: CoffeeSampleInput,
  authorUsername: string
): string {
  const parts = [
    `Café: ${sample.name}`,
    `Torrefação/Produtor: ${sample.roasterOrProducer}`,
    `Origem: ${sample.originRegion}`,
    `Variedade: ${sample.variety}`,
    `Processo: ${getProcessLabel(sample.process, sample.processCustom)}`,
    `Torra: ${getRoastLevelLabel(sample.roastLevel)}`,
    `Método: ${getBrewMethodLabel(sample.brewMethod, sample.brewMethodCustom)}`,
    `Cadastrado por: u/${authorUsername}`,
  ];
  if (sample.description) {
    parts.push(`Observações: ${sample.description}`);
  }
  return parts.join(' | ');
}

export class RedditService {
  constructor(private readonly reddit: RedditClientLike) {}

  async getCurrentUsernameSafe(): Promise<string | null> {
    try {
      const username = await this.reddit.getCurrentUsername();
      return username ?? null;
    } catch {
      return null;
    }
  }

  async createCoffeePost(params: {
    subredditName: string;
    sample: CoffeeSampleInput;
    authorUsername: string;
  }): Promise<{ postId: string; postUrl: string; postedAs: 'USER' | 'APP' }> {
    const title = buildCoffeePostTitle(params.sample);
    const ugcText = buildCoffeeUgcText(params.sample, params.authorUsername);
    const postData = {
      kind: 'sca_coffee',
      coffeeName: params.sample.name.slice(0, 120),
      roasterOrProducer: params.sample.roasterOrProducer.slice(0, 100),
      createdByUsername: params.authorUsername,
      version: 1,
    };

    try {
      const post = await this.reddit.submitCustomPost({
        subredditName: params.subredditName,
        title,
        entry: 'default',
        runAs: 'USER',
        userGeneratedContent: { text: ugcText },
        postData,
      });
      return {
        postId: post.id,
        postUrl: resolvePostUrl(params.subredditName, post),
        postedAs: 'USER',
      };
    } catch (userError) {
      console.warn(
        '[RedditService] submitCustomPost(runAs: USER) indisponível, aplicando fallback para APP:',
        userError instanceof Error ? userError.message : String(userError)
      );
      const post = await this.reddit.submitCustomPost({
        subredditName: params.subredditName,
        title,
        entry: 'default',
        runAs: 'APP',
        postData,
      });
      return {
        postId: post.id,
        postUrl: resolvePostUrl(params.subredditName, post),
        postedAs: 'APP',
      };
    }
  }

  async createHubPost(subredditName: string): Promise<{ postId: string; postUrl: string }> {
    const post = await this.reddit.submitCustomPost({
      subredditName,
      title: '☕ Avaliação Sensorial SCA — Cadastre e avalie cafés especiais',
      entry: 'default',
      runAs: 'APP',
      postData: { kind: 'sca_hub', version: 1 },
    });
    return {
      postId: post.id,
      postUrl: resolvePostUrl(subredditName, post),
    };
  }
}
