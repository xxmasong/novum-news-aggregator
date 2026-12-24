import { useMemo } from 'react';
import StoryHead from '@/components/molecules/story/StoryHead';
import useNews from '@/hooks/useNews';
import { storyFromArticles } from '@/lib/stories';
import { StoryView } from '@/types/story';

/**
 * Head of the article page: the story this article belongs to when it was
 * opened from a grouped card, otherwise the article on its own.
 */
export function useArticleStory(): StoryView | null {
  const { article, story } = useNews();
  return useMemo(() => {
    if (!article) return null;
    if (story?.origin === 'feed' && story.feed?.some((a) => a.title === article.title)) {
      return story;
    }
    return storyFromArticles([article]);
  }, [article, story]);
}

function ArticleHead() {
  const story = useArticleStory();
  if (!story) return null;
  return <StoryHead story={story} dek="" />;
}

export default ArticleHead;
