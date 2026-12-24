import { useMemo, useState } from 'react';
import styled from 'styled-components';
import { Link, RouteComponentProps } from 'react-router-dom';
import MainTemplate from '@/components/molecules/main/MainTemplate';
import MainResponsive from '@/components/atoms/MainResponsive';
import ArticleCardList from '@/components/atoms/FlatArticleCardList';
import AgreementBar from '@/components/atoms/AgreementBar';
import SelectMenu, { SelectMenuOption } from '@/components/atoms/SelectMenu';
import FollowButton from '@/components/atoms/FollowButton';
import AppBanners from '@/components/molecules/banner/AppBanners';
import EmptyState from '@/components/molecules/main/EmptyState';
import useCategoryNews from '@/hooks/useCategoryNews';
import useStoryFeed from '@/hooks/useStoryFeed';
import useNews from '@/hooks/useNews';
import { agreementCounts, outletCount, storiesFromArticles, storyPath } from '@/lib/stories';
import { categoryLabel, plural } from '@/lib/labels';
import { StoryView } from '@/types/story';
import { fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';

type Sort = 'covered' | 'latest' | 'disputed' | 'single';

const time = (s: StoryView) => new Date(s.updatedAt).getTime() || 0;
const disputes = (s: StoryView) => s.agreement?.disputed.length || 0;

const sorters: Record<Sort, (list: StoryView[]) => StoryView[]> = {
  covered: (list) => [...list].sort((a, b) => b.articles.length - a.articles.length || time(b) - time(a)),
  latest: (list) => [...list].sort((a, b) => time(b) - time(a)),
  disputed: (list) => [...list].sort((a, b) => disputes(b) - disputes(a) || b.articles.length - a.articles.length),
  single: (list) => list.filter((s) => s.articles.length === 1),
};

function CategoryFeed({ category, stories, loading, onRetry }: {
  category: string;
  stories: StoryView[];
  loading: boolean;
  onRetry?: () => void;
}) {
  const { openStory } = useNews();
  const [sort, setSort] = useState<Sort>('covered');
  const hasAgreement = stories.some((s) => s.agreement);
  const options: SelectMenuOption<Sort>[] = [
    { value: 'covered', label: 'Most covered' },
    { value: 'latest', label: 'Latest' },
    ...(hasAgreement ? [{ value: 'disputed' as Sort, label: 'Most disputed' }] : []),
    { value: 'single', label: 'Single source' },
  ];
  const active = hasAgreement || sort !== 'disputed' ? sort : 'covered';
  const sorted = useMemo(() => sorters[active](stories), [active, stories]);
  const contested = useMemo(
    () => stories.filter((s) => disputes(s) > 0).sort((a, b) => disputes(b) - disputes(a)).slice(0, 3),
    [stories],
  );
  const coverage = useMemo(() => {
    const counts = new Map<string, number>();
    stories.forEach((s) => new Set(s.articles.map((a) => a.outlet)).forEach((o) => counts.set(o, (counts.get(o) || 0) + 1)));
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [stories]);
  const label = categoryLabel(category);

  return (
    <>
      <Head>
        <div>
          <div className="kick">Category</div>
          <h1>{label}</h1>
          <p aria-live="polite">
            {stories.length
              ? `${plural(stories.length, 'story', 'stories')} from ${plural(outletCount(stories), 'outlet')}, grouped by event.`
              : loading ? 'Loading stories…' : ''}
          </p>
        </div>
        <div className="controls">
          {category !== 'top' && <FollowButton kind="category" value={category} label={label} />}
          <SelectMenu label="Sort" value={active} options={options} onChange={setSort} />
        </div>
      </Head>
      <AppBanners onRetry={onRetry} offerInstall={false} />
      <Columns>
        <div>
          {!loading && !sorted.length ? (
            <EmptyState title={sort === 'single' ? 'No single-source stories' : `No ${label.toLowerCase()} stories yet`}>
              {sort === 'single' ? 'Every story here has more than one outlet.' : 'Try again in a few minutes.'}
            </EmptyState>
          ) : (
            <ArticleCardList stories={sorted} loading={loading} />
          )}
        </div>
        {(contested.length > 0 || coverage.length > 1) && (
          <aside className="side">
            {contested.length > 0 && (
              <Box>
                <h4>Most disputed in {label}</h4>
                {contested.map((s) => (
                  <div className="item" key={s.id}>
                    <Link to={storyPath(s)} onClick={() => openStory(s)}>{s.title}</Link>
                    <AgreementBar {...agreementCounts(s)!} />
                  </div>
                ))}
              </Box>
            )}
            {coverage.length > 1 && (
              <Box className="hide-phone">
                <h4>Who covers {label} most</h4>
                <div className="cov">
                  {coverage.map(([outlet, count]) => (
                    <div key={outlet}>
                      <span className="name">{outlet}</span>
                      <span className="track" aria-hidden="true">
                        <i style={{ width: `${(count / coverage[0][1]) * 100}%` }} />
                      </span>
                      <b aria-label={plural(count, 'story', 'stories')}>{count}</b>
                    </div>
                  ))}
                </div>
              </Box>
            )}
          </aside>
        )}
      </Columns>
    </>
  );
}

function FallbackCategoryFeed({ category }: { category: string }) {
  const { newsByCategory, loading } = useCategoryNews(category);
  const articles = newsByCategory?.[category as keyof typeof newsByCategory] || [];
  const stories = useMemo(() => storiesFromArticles(articles), [articles]);
  return <CategoryFeed category={category} stories={stories} loading={!stories.length || loading} />;
}

function CategoryPage({ match }: RouteComponentProps<{
  category: string;
}>) {
  const { category } = match.params;
  const feed = useStoryFeed({ category });

  return (
    <MainTemplate>
      <MainResponsive>
        <HomeBlock>
          {feed.mode === 'fallback' ? (
            <FallbackCategoryFeed key={category} category={category} />
          ) : (
            <CategoryFeed
              key={category}
              category={category}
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
  padding-top: 24px;
  padding-bottom: 40px;
  ${media.phone} {
    padding-top: 16px;
  }
`;

const Head = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 16px;
  align-items: end;
  padding-bottom: 16px;
  margin-bottom: 20px;
  border-bottom: 2px solid ${themedPalette.ink};
  .kick {
    font-size: 13px;
    font-weight: 600;
    color: ${themedPalette.mute};
  }
  h1 {
    margin: 4px 0 6px;
    font-size: 64px;
    letter-spacing: -0.03em;
    overflow-wrap: anywhere;
  }
  p {
    margin: 0;
    color: ${themedPalette.mute};
    font-size: 15px;
  }
  .controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 8px 12px;
  }
  ${media.phone} {
    grid-template-columns: minmax(0, 1fr);
    .controls {
      justify-content: space-between;
    }
    h1 {
      font-size: 44px;
    }
  }
`;

const Columns = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: 28px;
  .side {
    display: grid;
    gap: 18px;
    align-content: start;
  }
  ${media.tablet} {
    grid-template-columns: minmax(0, 1fr);
  }
  ${media.phone} {
    .hide-phone {
      display: none;
    }
  }
`;

const Box = styled.div`
  border: 1px solid ${themedPalette.line};
  border-radius: 14px;
  padding: 16px;
  h4 {
    margin: 0 0 10px;
    font: 700 15px/1.3 ${fonts.sans};
    letter-spacing: 0;
  }
  .item {
    display: grid;
    gap: 8px;
    padding: 6px 0 14px;
    border-bottom: 1px solid ${themedPalette.line};
  }
  .item:last-child {
    border-bottom: 0;
    padding-bottom: 0;
  }
  .item a {
    font: 600 18px/1.2 ${fonts.serif};
  }
  .cov {
    display: grid;
    gap: 6px;
  }
  .cov > div {
    display: grid;
    grid-template-columns: 110px minmax(0, 1fr) 28px;
    gap: 8px;
    align-items: center;
    font-size: 13px;
  }
  .cov .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cov .track {
    height: 8px;
    border-radius: 6px;
    background: ${themedPalette.line};
    overflow: hidden;
  }
  .cov .track i {
    display: block;
    height: 100%;
    background: ${themedPalette.ink};
  }
`;

export default CategoryPage;
