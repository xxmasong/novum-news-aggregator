import { describe, expect, it } from 'vitest';
import {
  Follow,
  followingFeed,
  matchesFollow,
  mergeFollows,
  mergeSaved,
  normalizeFollow,
  toSnapshot,
  whyReason,
} from './reader';
import type { Story } from '@/types/story';

const article = (id: string, outlet: string, title = 'Headline') => ({
  id, title, link: `https://x.example/${id}`, outlet, outletUrl: null,
  publishedAt: '2026-12-22T10:00:00Z', description: null, image: null,
});

const story = (over: Partial<Story>): Story => ({
  id: 'st1', title: 'Strong earthquake shakes Santiago', category: 'world', image: null,
  updatedAt: '2026-12-22T10:00:00Z', articles: [article('1', 'BBC')], brief: null, agreement: null,
  framing: [], timeline: [], ...over,
});

describe('follows', () => {
  it('normalizes values like the server', () => {
    expect(normalizeFollow('  Climate   Talks ')).toBe('climate talks');
  });

  it('matches categories exactly and keywords by word prefix', () => {
    const s = story({});
    expect(matchesFollow(s, { kind: 'category', value: 'World' })).toBe(true);
    expect(matchesFollow(s, { kind: 'category', value: 'science' })).toBe(false);
    expect(matchesFollow(s, { kind: 'keyword', value: 'Earthquake' })).toBe(true);
    expect(matchesFollow(s, { kind: 'keyword', value: 'quake' })).toBe(false);
    expect(matchesFollow(story({ title: 'Earthquakes rise' }), { kind: 'keyword', value: 'earthquake' })).toBe(true);
  });

  it('merges without duplicates', () => {
    const a: Follow[] = [{ kind: 'category', value: 'world' }];
    const b: Follow[] = [{ kind: 'category', value: 'World' }, { kind: 'keyword', value: 'rates' }];
    expect(mergeFollows(a, b).map((f) => f.value)).toEqual(['world', 'rates']);
  });
});

describe('why you are seeing this', () => {
  it('names the first matching follow', () => {
    expect(whyReason(story({}), [{ kind: 'category', value: 'world' }])).toBe('Because you follow World');
    expect(whyReason(story({}), [{ kind: 'keyword', value: 'santiago' }])).toBe('Because you follow “santiago”');
  });

  it('falls back to coverage, or nothing', () => {
    const wide = story({ articles: [article('1', 'BBC'), article('2', 'NPR'), article('3', 'BBC')] });
    expect(whyReason(wide, [])).toBe('Covered by 2 outlets');
    expect(whyReason(story({}), [])).toBeNull();
  });
});

describe('saved stories', () => {
  it('merges by id, newest first', () => {
    const s = story({});
    const merged = mergeSaved(
      [{ id: 'a', savedAt: '2026-12-20T00:00:00Z', story: s }],
      [{ id: 'b', savedAt: '2026-12-21T00:00:00Z', story: s }, { id: 'a', savedAt: '2026-12-22T00:00:00Z', story: s }],
    );
    expect(merged.map((x) => x.id)).toEqual(['b', 'a']);
    expect(merged[1].savedAt).toBe('2026-12-20T00:00:00Z');
  });

  it('snapshots drop client-only fields', () => {
    const snap = toSnapshot({ ...story({}), origin: 'api', feed: [] });
    expect(Object.keys(snap)).not.toContain('origin');
    expect(Object.keys(snap)).not.toContain('feed');
  });
});

describe('following feed', () => {
  it('keeps matching stories once, newest first, with reasons', () => {
    const older = story({ id: 'o', category: 'technology', updatedAt: '2026-12-21T00:00:00Z' });
    const newer = story({ id: 'n', category: 'technology', updatedAt: '2026-12-22T00:00:00Z' });
    const other = story({ id: 'x', category: 'sports' });
    const { stories, reasons } = followingFeed([[older, other], [newer, older]], [{ kind: 'category', value: 'technology' }]);
    expect(stories.map((s) => s.id)).toEqual(['n', 'o']);
    expect(reasons.n).toBe('Because you follow Technology');
  });
});
