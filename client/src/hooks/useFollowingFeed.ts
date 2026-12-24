import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { stories as endpoint } from '@/services/StoryService';
import { fromApi } from '@/lib/stories';
import { Follow, followKey, followingFeed } from '@/lib/reader';
import { Story, StoryView } from '@/types/story';

/** Most follows read per refresh; one request each. */
const MAX_REQUESTS = 8;

/**
 * Stories matching the reader's follows: a category follow reads that
 * category, a keyword follow searches for it. Results are merged, newest first.
 */
export default function useFollowingFeed(follows: Follow[], skip = false) {
  const [lists, setLists] = useState<Story[][]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const key = follows.map(followKey).sort().join('|');

  const load = useCallback(async () => {
    const id = ++request.current;
    if (!follows.length) {
      setLists([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const results = await Promise.all(
      follows.slice(0, MAX_REQUESTS).map((f) =>
        endpoint(f.kind === 'category' ? { category: f.value } : { q: f.value }),
      ),
    );
    if (id !== request.current) return;
    setFailed(results.every((r) => r === null));
    setLists(results.map((r) => r?.data || []));
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (!skip) load();
  }, [load, skip]);

  const { stories, reasons } = useMemo(() => {
    const feed = followingFeed(lists, follows);
    return { stories: feed.stories.map(fromApi) as StoryView[], reasons: feed.reasons };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lists, key]);

  return { stories, reasons, loading, failed, reload: load };
}
