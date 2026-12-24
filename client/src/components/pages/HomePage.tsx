import { useMemo } from 'react';
import styled from 'styled-components';
import ArticleCardGrid from '@/components/atoms/ArticleCardGrid';
import MainTemplate from '@/components/molecules/main/MainTemplate';
import MainResponsive from '@/components/atoms/MainResponsive';
import Dateline from '@/components/molecules/main/Dateline';
import EmptyState from '@/components/molecules/main/EmptyState';
import AppBanners from '@/components/molecules/banner/AppBanners';
import useHeadlineNews from '@/hooks/useHeadlineNews';
import useStoryFeed from '@/hooks/useStoryFeed';
import { storiesFromArticles } from '@/lib/stories';
import { plural } from '@/lib/labels';
import { StoryView } from '@/types/story';

function HomeFeed({ stories, loading, onRetry }: {
  stories: StoryView[];
  loading: boolean;
  onRetry?: () => void;
}) {
  return (
    <>
      <Dateline stories={stories} loading={loading} />
      <AppBanners
        onRetry={onRetry}
        savedNote={stories.length ? `Showing ${plural(stories.length, 'story', 'stories')} saved on this device.` : undefined}
      />
      {!loading && !stories.length ? (
        <EmptyState title="No stories yet">
          New stories appear here as outlets publish them. Try again in a few minutes.
        </EmptyState>
      ) : (
        <ArticleCardGrid stories={stories} loading={loading} variant="front" />
      )}
    </>
  );
}

/** The article endpoints, grouped in the browser, for when stories fail. */
function FallbackHomeFeed() {
  const { articles, loading } = useHeadlineNews();
  const stories = useMemo(() => storiesFromArticles(articles || []), [articles]);
  return <HomeFeed stories={stories} loading={!stories.length || loading} />;
}

function HomePage() {
  const feed = useStoryFeed({});

  return (
    <MainTemplate>
      <MainResponsive>
        <HomeBlock>
          {feed.mode === 'fallback' ? (
            <FallbackHomeFeed />
          ) : (
            <HomeFeed
              stories={feed.stories}
              loading={feed.mode === 'pending' || feed.loading}
              onRetry={feed.reload}
            />
          )}
        </HomeBlock>
      </MainResponsive>
    </MainTemplate>
  );
}

const HomeBlock = styled.main`
  padding-bottom: 40px;
`;

export default HomePage;
