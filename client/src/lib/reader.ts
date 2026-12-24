// Follows, saved stories and "why you're seeing this" reasons. Pure helpers,
// shared by the reader store, the provider and the pages.

import type { Story, StoryView } from '@/types/story';
import { categoryLabel, plural } from './labels';

export type FollowKind = 'category' | 'keyword';

export type Follow = {
  kind: FollowKind;
  value: string;
  followedAt?: string | null;
};

export type SavedStory = {
  id: string;
  savedAt: string;
  story: Story;
};

/** Lower-cased and single-spaced, the same rule the server uses. */
export const normalizeFollow = (value: string) =>
  value.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 64);

export const followKey = (f: Pick<Follow, 'kind' | 'value'>) => `${f.kind}:${normalizeFollow(f.value)}`;

export const followLabel = (f: Pick<Follow, 'kind' | 'value'>) =>
  f.kind === 'category' ? categoryLabel(f.value) : `“${f.value}”`;

const words = (text: string) =>
  ` ${text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `;

/** True when the story belongs to a followed category or mentions a followed keyword. */
export function matchesFollow(story: Pick<Story, 'category' | 'title' | 'articles'>, follow: Follow): boolean {
  if (follow.kind === 'category') return story.category === normalizeFollow(follow.value);
  // Word-prefix match: "earthquake" finds "earthquakes", "art" does not find "start".
  const needle = words(follow.value).trimEnd();
  if (needle.trim() === '') return false;
  const hay = words([story.title, ...story.articles.map((a) => `${a.title} ${a.description || ''}`)].join(' '));
  return hay.includes(needle);
}

export const outletsOf = (story: Pick<Story, 'articles'>) => new Set(story.articles.map((a) => a.outlet)).size;

/**
 * One line that says why a story is on a personalized feed: the first follow
 * it matches, otherwise how widely it is covered. Null when there is nothing
 * honest to say.
 */
export function whyReason(story: Pick<Story, 'category' | 'title' | 'articles'>, follows: Follow[]): string | null {
  const match = follows.find((f) => matchesFollow(story, f));
  if (match) return `Because you follow ${followLabel(match)}`;
  const outlets = outletsOf(story);
  if (outlets >= 2) return `Covered by ${plural(outlets, 'outlet')}`;
  return null;
}

/** Union of two follow lists, first occurrence wins, order kept. */
export function mergeFollows(a: Follow[], b: Follow[]): Follow[] {
  const seen = new Set<string>();
  const out: Follow[] = [];
  [...a, ...b].forEach((f) => {
    const value = normalizeFollow(f.value);
    const key = `${f.kind}:${value}`;
    if (!value || seen.has(key)) return;
    seen.add(key);
    out.push({ ...f, value });
  });
  return out;
}

/** Union of two saved lists by story id, newest saved first. */
export function mergeSaved(a: SavedStory[], b: SavedStory[]): SavedStory[] {
  const byId = new Map<string, SavedStory>();
  [...a, ...b].forEach((s) => {
    if (!byId.has(s.id)) byId.set(s.id, s);
  });
  return Array.from(byId.values()).sort(
    (x, y) => (Date.parse(y.savedAt) || 0) - (Date.parse(x.savedAt) || 0),
  );
}

/** The story in the stories API shape, without client-only fields. */
export function toSnapshot(story: StoryView | Story): Story {
  const { id, title, category, image, updatedAt, articles, brief, agreement, framing, timeline } = story;
  return { id, title, category, image, updatedAt, articles, brief, agreement, framing, timeline };
}

/** Only stories from the stories endpoint have a stable id worth saving. */
export const canSave = (story: Pick<StoryView, 'origin'>) => story.origin === 'api';

/** Stories for the Following feed: unique, newest first, each with its reason. */
export function followingFeed(lists: Story[][], follows: Follow[]): { stories: Story[]; reasons: Record<string, string> } {
  const byId = new Map<string, Story>();
  lists.flat().forEach((s) => {
    if (!byId.has(s.id) && follows.some((f) => matchesFollow(s, f))) byId.set(s.id, s);
  });
  const stories = Array.from(byId.values()).sort(
    (a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0),
  );
  const reasons: Record<string, string> = {};
  stories.forEach((s) => {
    const r = whyReason(s, follows);
    if (r) reasons[s.id] = r;
  });
  return { stories, reasons };
}
