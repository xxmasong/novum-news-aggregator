import { useEffect, useState } from 'react';
import { stories as endpoint } from '@/services/StoryService';
import { fromApi } from '@/lib/stories';
import { Story, StoryView } from '@/types/story';

/** Other stories in the same category, for the story page side panel. */
export default function useRelatedStories(story: Story | null) {
  const [related, setRelated] = useState<StoryView[]>([]);
  const [loading, setLoading] = useState(false);
  const category = story?.category;
  const id = story?.id;

  useEffect(() => {
    if (!id) return;
    let live = true;
    setLoading(true);
    (async () => {
      const data = await endpoint({ category });
      if (!live) return;
      setRelated((data?.data || []).filter((s) => s.id !== id).slice(0, 3).map(fromApi));
      setLoading(false);
    })();
    return () => {
      live = false;
    };
  }, [id, category]);

  return { related, loading };
}
