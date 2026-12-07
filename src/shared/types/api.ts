import type { Locale } from '../i18n/types.js';
import type {
  CoffeeSample,
  CoffeeSampleInput,
  CommunityAggregate,
  RecentCoffeeSummary,
  ScaEvaluation,
  ScaEvaluationInput,
} from './sca.js';

export type EvaluationSortOption = 'recent' | 'highest' | 'lowest';

export interface CurrentUserContext {
  userId: string | null;
  username: string | null;
  isAuthenticated: boolean;
}

export interface InitResponse {
  postId: string;
  subredditName: string;
  defaultLocale: Locale;
  currentUser: CurrentUserContext;
  coffee: CoffeeSample | null;
  aggregate: CommunityAggregate | null;
  myEvaluation: ScaEvaluation | null;
  evaluations: ScaEvaluation[];
  recentCoffees: RecentCoffeeSummary[];
}

export type UpsertEvaluationRequest = ScaEvaluationInput;

export interface UpsertEvaluationResponse {
  evaluation: ScaEvaluation;
  aggregate: CommunityAggregate;
  evaluations: ScaEvaluation[];
}

export interface DeleteEvaluationResponse {
  deleted: boolean;
  aggregate: CommunityAggregate;
  evaluations: ScaEvaluation[];
}

export interface ListEvaluationsResponse {
  evaluations: ScaEvaluation[];
  total: number;
  page: number;
  limit: number;
  sort: EvaluationSortOption;
}

export interface CreateCoffeeRequest {
  coffee: CoffeeSampleInput;
  initialEvaluation?: ScaEvaluationInput;
}

export interface CreateCoffeeResponse {
  postId: string;
  postUrl: string;
  coffee: CoffeeSample;
  postedAs: 'USER' | 'APP';
}

export interface RecentCoffeesResponse {
  coffees: RecentCoffeeSummary[];
}

export interface UploadPhotoRequest {
  dataUrl: string;
}

export interface UploadPhotoResponse {
  mediaId: string;
  mediaUrl: string;
}

export interface ApiErrorResponse {
  error: string;
  details?: string[];
}
