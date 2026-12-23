// Groups articles that report the same story, so the home grid shows one card
// per story with the other outlets listed, instead of five near-identical
// headlines from five wire-service rewrites.
//
// Two headlines are the same story when their content words overlap enough
// (Jaccard similarity on lower-cased words, stop words and short words left
// out). Grouping is greedy and keeps feed order: the first article seen for a
// story leads it. That is O(n^2) over a page, fine for the few dozen articles
// a page holds.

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
