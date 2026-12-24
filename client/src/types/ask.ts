import { Cited } from './story';

/** Shapes of POST /api/news/ask, see docs/ASK-API.md. */

export type AskSource = {
  id: string;
  storyId: string | null;
  outlet: string;
  outletUrl: string | null;
  title: string;
  description: string | null;
  link: string;
  image: string | null;
  publishedAt: string;
};

export type AskResponse = {
  answer: { sentences: Cited[] };
  sources: AskSource[];
  followups: string[];
  note: string | null;
  meta: { ms: number; model: string | null; cached: boolean };
};

export type AskError = 'rate' | 'invalid' | 'network';
