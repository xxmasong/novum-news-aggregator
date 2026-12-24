import { NewsDataArticle } from './news';

/** Shapes of GET /api/news/stories, see docs/STORIES-API.md. */

export type StoryArticle = {
  id: string;
  title: string;
  link: string;
  outlet: string;
  outletUrl: string | null;
  publishedAt: string;
  description: string | null;
  image: string | null;
};

export type Cited = {
  text: string;
  cites: string[];
};

export type StoryBrief = {
  sentences: Cited[];
  method: 'model' | 'extractive';
};

export type StoryAgreement = {
  shared: Cited[];
  partial: Cited[];
  disputed: { text: string; sides: Cited[] }[];
};

export type FramingTone = 'neutral' | 'alarming' | 'positive' | 'critical';

export type StoryFraming = {
  articleId: string;
  headline: string;
  tone: FramingTone;
};

export type StoryTimelineEntry = {
  at: string;
  text: string;
  cites: string[];
};

export type Story = {
  id: string;
  title: string;
  category: string;
  image: string | null;
  updatedAt: string;
  articles: StoryArticle[];
  brief: StoryBrief | null;
  agreement: StoryAgreement | null;
  framing: StoryFraming[];
  timeline: StoryTimelineEntry[];
};

export type StoriesResponse = {
  data: Story[];
  page: number;
  hasMore: boolean;
  updatedAt: string;
};

/**
 * A story as the client shows it. Stories built in the browser from the
 * article endpoints (when the stories endpoint is unavailable) keep the
 * original articles so the article page can open them.
 */
export type StoryView = Story & {
  origin: 'api' | 'feed';
  feed?: NewsDataArticle[];
};
