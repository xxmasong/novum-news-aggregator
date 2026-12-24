import { useCallback, useEffect, useRef, useState } from 'react';
import useScrollPagination from '@/hooks/useScrollPagination';
import { stories as endpoint, StoriesQuery } from '@/services/StoryService';
import { fromApi } from '@/lib/stories';
import { StoryView } from '@/types/story';

export type StoryFeedMode = 'pending' | 'api' | 'fallback';

/**
 * Reads the stories endpoint for one feed (home, a category or a search).
 * When the first page fails the mode turns to "fallback" and the page shows
 * the article endpoints, grouped in the browser, instead.
 */
export default function useStoryFeed({ category, q, skip }: StoriesQuery & { skip?: boolean }) {
  const [items, setItems] = useState<StoryView[]>([]);
  const [mode, setMode] = useState<StoryFeedMode>('pending');
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const page = useRef(0);
  const request = useRef(0);

  const load = useCallback(async (reset: boolean) => {
    const id = ++request.current;
    const next = reset ? 1 : page.current + 1;
    setLoading(true);
    const data = await endpoint({ category, q, page: next });
    if (id !== request.current) return;
    if (data) {
      page.current = data.page || next;
      setItems((prev) => {
        const list = reset ? [] : prev;
        const seen = new Set(list.map((s) => s.id));
        return [...list, ...data.data.filter((s) => !seen.has(s.id)).map(fromApi)];
      });
      setHasMore(data.hasMore);
      setUpdatedAt(data.updatedAt);
      setMode('api');
    } else if (reset) {
      setItems([]);
      setHasMore(false);
      setMode('fallback');
    }
    setLoading(false);
  }, [category, q]);

  useEffect(() => {
    if (skip) return;
    page.current = 0;
    setMode('pending');
    load(true);
  }, [load, skip]);

  const loadMore = useCallback(() => load(false), [load]);
  const reload = useCallback(() => load(true), [load]);

  useScrollPagination({
    offset: items.length,
    stop: mode !== 'api' || !hasMore || loading,
    onLoadMoreByOffset: loadMore,
  });

  return { stories: items, mode, loading, hasMore, updatedAt, reload };
}
