import React, { useCallback, useEffect, useState } from 'react';
import styled from 'styled-components';
import { useHistory } from 'react-router-dom';
import StoryHead from '@/components/molecules/story/StoryHead';
import StoryActions from '@/components/molecules/story/StoryActions';
import StoryBrief from '@/components/molecules/story/StoryBrief';
import AgreeDisagree from '@/components/molecules/story/AgreeDisagree';
import FramingStrip from '@/components/molecules/story/FramingStrip';
import Timeline from '@/components/molecules/story/Timeline';
import SourceCoverage from '@/components/molecules/story/SourceCoverage';
import { StoryLayout } from '@/components/molecules/story/StoryParts';
import ArticleSkeleton from '@/components/molecules/article/ArticleSkeleton';
import AppBanners from '@/components/molecules/banner/AppBanners';
import EmptyState from '@/components/molecules/main/EmptyState';
import MainResponsive from '@/components/atoms/MainResponsive';
import RelatedArticle, { SourceHighlight } from '@/components/organisms/article/RelatedArticle';
import useStory from '@/hooks/useStory';
import useRelatedStories from '@/hooks/useRelatedStories';
import { themedPalette } from '@/styles/themes';

export type StoryViewerProps = {
  id: string;
};

function StoryViewer({ id }: StoryViewerProps) {
  const history = useHistory();
  const { story, loading, failed, savedCopy } = useStory(id);
  const { related, loading: relatedLoading } = useRelatedStories(story);
  const [active, setActive] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<SourceHighlight>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    setActive(null);
  }, [id]);

  const onCite = useCallback((articleId: string) => {
    setActive(articleId);
    setHighlight((prev) => ({ id: articleId, seq: (prev?.seq || 0) + 1 }));
  }, []);

  if (loading && !story) {
    return (
      <MainResponsive>
        <ArticleSkeleton />
      </MainResponsive>
    );
  }

  if (!story || failed) {
    return (
      <MainResponsive>
        <EmptyState title="This story isn’t available">
          It may have been merged into another story, or the connection dropped.{' '}
          <BackButton type="button" onClick={() => history.push('/')}>Back to top stories</BackButton>
        </EmptyState>
      </MainResponsive>
    );
  }

  const hasBrief = !!story.brief?.sentences.some((s) => s.text);

  return (
    <MainResponsive>
      <StoryLayout>
        <article>
          <AppBanners offerInstall={false} />
          <StoryHead story={story} />
          <StoryActions story={story} savedCopy={savedCopy} />
          <StoryBrief story={story} active={active} onCite={onCite} />
          {!hasBrief && <SourceCoverage story={story} />}
          <AgreeDisagree story={story} active={active} onCite={onCite} />
          <FramingStrip story={story} />
          <Timeline story={story} active={active} onCite={onCite} />
        </article>
        <RelatedArticle
          story={story}
          highlight={highlight}
          related={related}
          relatedLoading={relatedLoading}
        />
      </StoryLayout>
    </MainResponsive>
  );
}

const BackButton = styled.button`
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 4px;
  border: 0;
  background: none;
  color: ${themedPalette.cite};
  font: inherit;
  font-weight: 600;
  cursor: pointer;
`;

export default React.memo(StoryViewer);
