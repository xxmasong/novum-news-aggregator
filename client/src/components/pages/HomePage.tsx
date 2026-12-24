import { useMemo, useState } from 'react';
import styled from 'styled-components';
import { Link } from 'react-router-dom';
import SelectMenu from '@/components/atoms/SelectMenu';
import ArticleCardGrid from '@/components/atoms/ArticleCardGrid';
import MainTemplate from '@/components/molecules/main/MainTemplate';
import MainResponsive from '@/components/atoms/MainResponsive';
import Dateline from '@/components/molecules/main/Dateline';
import WhatsComing from '@/components/molecules/forecast/WhatsComing';
import EmptyState from '@/components/molecules/main/EmptyState';
import AppBanners from '@/components/molecules/banner/AppBanners';
import useHeadlineNews from '@/hooks/useHeadlineNews';
import useStoryFeed from '@/hooks/useStoryFeed';
import { storiesFromArticles } from '@/lib/stories';
import { plural } from '@/lib/labels';
import { StoryView } from '@/types/story';
import useReader from '@/hooks/useReader';
import useFollowingFeed from '@/hooks/useFollowingFeed';
import { whyReason } from '@/lib/reader';
import storage from '@/utils/storage';
import { themedPalette } from '@/styles/themes';

type FeedChoice = 'top' | 'following';
const FEED_KEY = 'novum:home-feed';

function HomeFeed({ stories, loading, onRetry, reasons }: {
  stories: StoryView[];
  loading: boolean;
  onRetry?: () => void;
  reasons?: Record<string, string>;
}) {
  return (
    <>
      <Dateline stories={stories} loading={loading} />
      <WhatsComing />
      <AppBanners
        onRetry={onRetry}
        savedNote={stories.length ? `Showing ${plural(stories.length, 'story', 'stories')} saved on this device.` : undefined}
      />
      {!loading && !stories.length ? (
        <EmptyState title="No stories yet">
          New stories appear here as outlets publish them. Try again in a few minutes.
        </EmptyState>
      ) : (
        <ArticleCardGrid stories={stories} loading={loading} variant="front" reasons={reasons} />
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

/** Stories matching the reader's follows, each with the follow it matched. */
function FollowingHomeFeed() {
  const { follows, ready } = useReader();
  const feed = useFollowingFeed(follows, !ready);

  if (ready && !follows.length) {
    return (
      <EmptyState title="Nothing followed yet">
        Follow a category from its page, or a story&rsquo;s topic from the story, and matching stories collect here.{' '}
        <Link to="/category/top">Browse categories</Link>
      </EmptyState>
    );
  }
  if (!feed.loading && feed.failed) {
    return (
      <>
        <AppBanners onRetry={feed.reload} />
        <EmptyState title="Your Following feed didn’t load">Try again in a moment.</EmptyState>
      </>
    );
  }
  return <HomeFeed stories={feed.stories} reasons={feed.reasons} loading={!ready || feed.loading} onRetry={feed.reload} />;
}

function HomePage() {
  const { follows } = useReader();
  const [choice, setChoice] = useState<FeedChoice>(() => (storage.getItem(FEED_KEY) === 'following' ? 'following' : 'top'));
  const following = choice === 'following';
  const feed = useStoryFeed({ skip: following });
  const reasons = useMemo(() => {
    if (!follows.length) return undefined;
    const out: Record<string, string> = {};
    feed.stories.forEach((s) => {
      const r = whyReason(s, follows);
      if (r) out[s.id] = r;
    });
    return out;
  }, [feed.stories, follows]);

  const pick = (value: FeedChoice) => {
    setChoice(value);
    storage.setItem(FEED_KEY, value);
  };

  return (
    <MainTemplate>
      <MainResponsive>
        <HomeBlock>
          <FeedBar>
            <SelectMenu<FeedChoice>
              label="Feed"
              value={choice}
              onChange={pick}
              options={[
                { value: 'top', label: 'Top stories' },
                { value: 'following', label: follows.length ? `Following (${follows.length})` : 'Following' },
              ]}
            />
            {reasons && !following && <span className="note">Personalized from what you follow</span>}
          </FeedBar>
          {following ? (
            <FollowingHomeFeed />
          ) : feed.mode === 'fallback' ? (
            <FallbackHomeFeed />
          ) : (
            <HomeFeed
              stories={feed.stories}
              reasons={reasons}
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

const FeedBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 14px;
  padding-top: 16px;
  .note {
    font-size: 13px;
    color: ${themedPalette.mute};
  }
`;

export default HomePage;
