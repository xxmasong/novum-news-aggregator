import { useEffect, useState } from 'react';
import { story as endpoint } from '@/services/StoryService';
import { fromApi } from '@/lib/stories';
import { StoryView } from '@/types/story';
import useNews from './useNews';
import useReader from './useReader';

/** One story by id; uses the copy from the feed while the request runs. */
export default function useStory(id: string) {
  const { story: opened } = useNews();
  const cached = opened && opened.id === id ? opened : null;
  const [story, setStory] = useState<StoryView | null>(cached);
  const [loading, setLoading] = useState(!cached);
  const [failed, setFailed] = useState(false);
  const [savedCopy, setSavedCopy] = useState(false);
  const { savedStory } = useReader();

  useEffect(() => {
    let live = true;
    setFailed(false);
    setSavedCopy(false);
    setLoading(!cached);
    if (cached) setStory(cached);
    (async () => {
      const data = await endpoint(id);
      if (!live) return;
      if (data) {
        setStory(fromApi(data));
      } else if (!cached) {
        // Offline, or the story was cleaned up: open the saved copy if there is one.
        const saved = await savedStory(id);
        if (!live) return;
        if (saved) {
          setStory(fromApi(saved.story));
          setSavedCopy(true);
        } else {
          setFailed(true);
        }
      }
      setLoading(false);
    })();
    return () => {
      live = false;
    };
  }, [id]);

  return { story, loading, failed, savedCopy };
}
