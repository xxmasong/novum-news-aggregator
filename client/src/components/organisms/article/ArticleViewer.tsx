import React, { useEffect, useMemo } from 'react';
import { useHistory } from 'react-router-dom';
import ArticleHead, { useArticleStory } from '@/components/molecules/article/ArticleHead';
import ArticleContent from '@/components/molecules/article/ArticleContent';
import ArticleSkeleton from '@/components/molecules/article/ArticleSkeleton';
import { StoryLayout } from '@/components/molecules/story/StoryParts';
import AppBanners from '@/components/molecules/banner/AppBanners';
import MainResponsive from '@/components/atoms/MainResponsive';
import RelatedArticle from './RelatedArticle';
import useArticle from '@/hooks/useArticle';
import useRelatedNews from '@/hooks/useRelatedNews';
import { storiesFromArticles } from '@/lib/stories';

export interface ArticleViewerProps {
  urlTitle: string;
}

/** Article page, used for stories built from the article endpoints. */
const ArticleViewer: React.FC<ArticleViewerProps> = ({
  urlTitle,
}) => {
  const history = useHistory();
  const { article, loading } = useArticle(urlTitle);
  const story = useArticleStory();
  const { articles: relatedArticles, loading: relatedLoading } = useRelatedNews();
  const related = useMemo(() => storiesFromArticles(relatedArticles), [relatedArticles]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [urlTitle]);
 
  useEffect(() => {
    if (!loading && article === null) {
      history.push('/');
    }
  }, [article, history, loading]);

  return (
    <MainResponsive>
      {loading || !story ? (
        <ArticleSkeleton />
      ) : (
        <StoryLayout>
          <article>
            <AppBanners offerInstall={false} />
            <ArticleHead />
            <ArticleContent />
          </article>
          <RelatedArticle
            story={story}
            related={related}
            relatedLoading={relatedLoading}
          />
        </StoryLayout>
      )}
    </MainResponsive>
  );
};

export default React.memo(ArticleViewer);
