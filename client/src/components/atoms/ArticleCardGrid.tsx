import React, { useMemo } from 'react';
import styled from 'styled-components';
import { Link } from 'react-router-dom';
import ArticleCard, { ArticleCardSkeleton } from './ArticleCard';
import Skeleton from './Skeleton';
import { fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import { NewsDataArticle } from '@/types/news';
import { StoryView } from '@/types/story';
import { storiesFromArticles, storyPath } from '@/lib/stories';
import { cardDate } from '@/utils/date';
import { plural } from '@/lib/labels';
import useNews from '@/hooks/useNews';

export type ArticleCardGridProps = {
  /** Stories from the stories endpoint. */
  stories?: StoryView[];
  /** Article results, grouped into stories in the browser (fallback). */
  articles?: NewsDataArticle[];
  loading?: boolean;
  /** "front": lead story, side brief, then the grid. "grid": the grid only. */
  variant?: 'front' | 'grid';
  /** Group article results by event; on by default. */
  group?: boolean;
  seeAllTo?: string;
  /** "Why you're seeing this" lines by story id, on personalized feeds. */
  reasons?: Record<string, string>;
};

const briefHeading = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Your brief this morning';
  if (hour < 18) return 'Your brief this afternoon';
  return 'Your brief this evening';
};

function ArticleCardGrid({
  stories,
  articles,
  loading,
  variant = 'grid',
  group = true,
  seeAllTo = '/category/top',
  reasons,
}: ArticleCardGridProps) {
  const { openStory } = useNews();
  const list = useMemo(
    () => stories ?? storiesFromArticles(articles || [], group),
    [stories, articles, group],
  );

  if (variant === 'front' && (list.length > 0 || loading)) {
    const [lead, ...rest] = list;
    const hasSide = rest.length > 0 || !!loading;
    return (
      <Front className={hasSide ? '' : 'solo'}>
        {lead ? <ArticleCard story={lead} lead reason={reasons?.[lead.id]} /> : <ArticleCardSkeleton lead />}
        {hasSide && <aside className="side" aria-label="In brief">
          <h4>{briefHeading()}</h4>
          {rest.slice(0, 3).map((story, i) => (
            <div className="brief-li" key={story.id}>
              <b aria-hidden="true">{i + 1}</b>
              <div>
                <Link to={storyPath(story)} onClick={() => openStory(story)}>
                  {story.title}
                </Link>
                <small>
                  {plural(story.articles.length, 'source')}
                  {story.updatedAt && ` · ${cardDate(story.updatedAt)}`}
                </small>
              </div>
            </div>
          ))}
          {!rest.length && loading &&
            Array.from({ length: 3 }).map((_, i) => (
              <div className="brief-li" key={i} aria-hidden="true">
                <b>{i + 1}</b>
                <div>
                  <Skeleton width="90%" />
                  <Skeleton width="40%" />
                </div>
              </div>
            ))}
        </aside>}
        {(rest.length > 0 || loading) && (
          <div className="sec">
            <h3>More stories</h3>
            <Link to={seeAllTo}>See all</Link>
          </div>
        )}
        <Grid>
          {rest.map((story) => (
            <ArticleCard key={story.id} story={story} reason={reasons?.[story.id]} />
          ))}
          {loading &&
            Array.from({ length: rest.length ? 3 : 6 }).map((_, i) => (
              <ArticleCardSkeleton key={i} />
            ))}
        </Grid>
      </Front>
    );
  }

  return (
    <Grid>
      {list.map((story) => (
        <ArticleCard key={story.id} story={story} reason={reasons?.[story.id]} />
      ))}
      {loading &&
        Array.from({ length: 6 }).map((_, i) => <ArticleCardSkeleton key={i} />)}
    </Grid>
  );
}

const Front = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 28px 36px;
  &.solo > article {
    grid-column: 1 / -1;
  }
  .side {
    border-left: 1px solid ${themedPalette.line};
    padding-left: 28px;
    display: grid;
    gap: 18px;
    align-content: start;
    h4 {
      margin: 0;
      font: 700 15px/1.3 ${fonts.sans};
      letter-spacing: 0;
    }
  }
  .brief-li {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 12px;
    padding-bottom: 16px;
    border-bottom: 1px solid ${themedPalette.line};
    b {
      font: 600 30px/1 ${fonts.serif};
      color: ${themedPalette.mute};
    }
    a {
      display: block;
      font: 600 18px/1.2 ${fonts.serif};
      overflow-wrap: anywhere;
    }
    ${media.hover} {
      a:hover {
        color: ${themedPalette.cite};
      }
    }
    small {
      display: block;
      color: ${themedPalette.mute};
      font-size: 13px;
      margin-top: 4px;
    }
  }
  .sec {
    grid-column: 1 / -1;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    border-top: 2px solid ${themedPalette.ink};
    padding-top: 10px;
    h3 {
      margin: 0;
      font-size: 26px;
    }
    a {
      font-weight: 600;
      font-size: 14px;
      color: ${themedPalette.cite};
      min-height: 44px;
      display: flex;
      align-items: center;
    }
  }
  ${media.tablet} {
    grid-template-columns: minmax(0, 1fr);
    .side {
      border-left: 0;
      padding-left: 0;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px 24px;
      h4 {
        grid-column: 1 / -1;
      }
    }
  }
  ${media.phone} {
    .side {
      grid-template-columns: minmax(0, 1fr);
    }
  }
`;

const Grid = styled.div`
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 32px 28px;
  ${media.tablet} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  ${media.phone} {
    grid-template-columns: minmax(0, 1fr);
    gap: 28px;
  }
`;

export default React.memo(ArticleCardGrid);
