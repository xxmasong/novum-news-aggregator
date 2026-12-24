// Groups articles that report the same story, so the home grid shows one card
// per story with the other outlets listed, instead of five near-identical
// headlines from five wire-service rewrites.
//
// Two headlines are the same story when their content words overlap enough
// (Jaccard similarity on lower-cased words, stop words and short words left
// out). Grouping is greedy and keeps feed order: the first article seen for a
// story leads it. That is O(n^2) over a page, fine for the few dozen articles
// a page holds.

import type { NewsDataArticle } from '@/types/news';
import type { StoryArticle as ApiArticle, Story as ApiStory, StoryView } from '@/types/story';

export type StoryArticle = { title: string; link?: string | null; source_id: string };

export type Story<T extends StoryArticle> = { lead: T; others: T[] };

const STOP = new Set(
  ('a an and are as at be by for from has have in into is it its of on or over says say said than that the their ' +
    'this to up was were will with after amid new how why what who').split(' '),
);

export function headlineWords(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2 && !STOP.has(w)),
  );
}

export function similarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  a.forEach((w) => {
    if (b.has(w)) shared += 1;
  });
  return shared / (a.size + b.size - shared);
}

export function groupStories<T extends StoryArticle>(articles: T[], threshold = 0.5): Story<T>[] {
  const stories: Array<Story<T> & { words: Set<string> }> = [];
  for (const article of articles) {
    if (!article?.title) continue;
    const words = headlineWords(article.title);
    const match = stories.find(
      (s) => (article.link && s.lead.link === article.link) || similarity(s.words, words) >= threshold,
    );
    if (match) {
      // The same outlet twice is a duplicate, not a second source.
      if (match.lead.source_id !== article.source_id && !match.others.some((o) => o.source_id === article.source_id)) {
        match.others.push(article);
      }
    } else {
      stories.push({ lead: article, others: [], words });
    }
  }
  return stories.map(({ lead, others }) => ({ lead, others }));
}

// ---- client story views ---------------------------------------------------
// Turns article-endpoint results into the same story shape the stories
// endpoint returns, so every card and page renders one model. Built stories
// have no brief, agreement, framing or timeline: those come from the server.


export const outletName = (id: string) =>
  id ? id.charAt(0).toUpperCase() + id.slice(1) : '';

const toApiArticle = (article: NewsDataArticle, index: number): ApiArticle => ({
  id: `${article.source_id || 'source'}-${index}`,
  title: article.title.trim(),
  link: article.link || '',
  outlet: outletName(article.source_id),
  outletUrl: null,
  publishedAt: article.pubDate,
  description: article.description,
  image: article.image_url,
});

export function storyFromArticles(group: NewsDataArticle[]): StoryView {
  const [lead] = group;
  return {
    id: `feed:${lead.link || lead.title}`,
    title: lead.title.trim(),
    category: lead.category?.[0] || 'top',
    image: group.find((a) => a.image_url)?.image_url || null,
    updatedAt: lead.pubDate,
    articles: group.map(toApiArticle),
    brief: null,
    agreement: null,
    framing: [],
    timeline: [],
    origin: 'feed',
    feed: group,
  };
}

/** Article results to story views, grouped by event unless `group` is false. */
export function storiesFromArticles(articles: NewsDataArticle[], group = true): StoryView[] {
  const list = (articles || []).filter((a) => a && a.title);
  const groups = group
    ? groupStories(list).map(({ lead, others }) => [lead, ...others])
    : list.map((a) => [a]);
  return groups.map(storyFromArticles);
}

export const fromApi = (story: ApiStory): StoryView => ({ ...story, origin: 'api' });

/** Where a story card leads: the story page, or the article page for built stories. */
export const storyPath = (story: StoryView) =>
  story.origin === 'api'
    ? `/story/${encodeURIComponent(story.id)}`
    : `/article/${encodeURI(story.title)}`;

/** Text without markup; feed descriptions sometimes carry HTML. */
export const plainText = (value: string | null | undefined) =>
  (value || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

export const storyDek = (story: Pick<ApiStory, 'articles'>) =>
  plainText(story.articles.find((a) => a.description)?.description);

export const outletCount = (stories: Pick<ApiStory, 'articles'>[]) =>
  new Set(stories.flatMap((s) => s.articles.map((a) => a.outlet))).size;

export const agreementCounts = (story: Pick<ApiStory, 'agreement'>) =>
  story.agreement
    ? {
        shared: story.agreement.shared.length,
        partial: story.agreement.partial.length,
        disputed: story.agreement.disputed.length,
      }
    : null;
