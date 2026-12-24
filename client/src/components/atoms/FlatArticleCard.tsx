import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import styled from 'styled-components';
import Skeleton from './Skeleton';
import SkeletonTexts from './SkeletonTexts';
import RatioImage from './RatioImage';
import AgreementBar from './AgreementBar';
import { OutletSources } from './OutletChip';
import { themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import { StoryView } from '@/types/story';
import useNews from '@/hooks/useNews';
import useReader from '@/hooks/useReader';
import useOnlineStatus from '@/hooks/useOnlineStatus';
import SaveButton from './SaveButton';
import { cardDate } from '@/utils/date';
import { agreementCounts, storyDek, storyPath } from '@/lib/stories';
import { categoryLabel } from '@/lib/labels';

interface ArticleCardProps {
  story: StoryView;
  showAgreement?: boolean;
}

/** A story as a list row: text on the left, image on the right. */
const FlatArticleCard = ({ story, showAgreement }: ArticleCardProps) => {
  const [broken, setBroken] = useState<string | null>(null);
  const { openStory } = useNews();
  const to = storyPath(story);
  const dek = storyDek(story);
  const counts = showAgreement ? agreementCounts(story) : null;
  const onOpen = useCallback(() => openStory(story), [openStory, story]);
  const { isSaved } = useReader();
  const online = useOnlineStatus();
  const greyed = !online && !isSaved(story.id);

  return (
    <ArticleCardBlock hasImage={!!story.image} className={greyed ? 'greyed' : ''}>
      <div className="text">
        <div className="top">
          <div className="kick">
            <em>{categoryLabel(story.category)}</em>
            {story.updatedAt && <span>{cardDate(story.updatedAt)}</span>}
            {greyed && <span className="offline">Not saved for offline</span>}
          </div>
          <SaveButton story={story} />
        </div>
        <h3>
          <Link to={to} onClick={onOpen}>
            {story.title}
          </Link>
        </h3>
        {dek && <p className="dek">{dek}</p>}
        <div className="sources">
          <OutletSources articles={story.articles} show={2} to={to} onOpen={onOpen} />
        </div>
        {counts && <AgreementBar {...counts} />}
      </div>
      {story.image && story.image !== broken && (
        <Link to={to} onClick={onOpen} aria-label={story.title} tabIndex={-1} className="art">
          <RatioImage widthRatio={1.4} heightRatio={1} src={story.image} alt="" onError={() => setBroken(story.image ?? null)} />
        </Link>
      )}
    </ArticleCardBlock>
  );
};

export function ArticleCardSkeleton() {
  return (
    <SkeletonBlock hasImage aria-hidden="true">
      <div className="text">
        <div className="kick">
          <Skeleton width="5rem" />
        </div>
        <h3>
          <SkeletonTexts wordLengths={[4, 3, 2, 5, 3, 6]} useFlex />
        </h3>
        <div className="line">
          <SkeletonTexts wordLengths={[2, 4, 3, 6, 2, 7]} useFlex />
        </div>
      </div>
      <div className="art">
        <div className="thumbnail-skeleton-wrapper">
          <Skeleton className="skeleton" />
        </div>
      </div>
    </SkeletonBlock>
  );
}

const ArticleCardBlock = styled.article<{ hasImage: boolean }>`
  display: grid;
  grid-template-columns: ${(p: { hasImage: boolean }) => (p.hasImage ? 'minmax(0, 1fr) 180px' : 'minmax(0, 1fr)')};
  gap: 20px;
  padding: 20px 0;
  border-bottom: 1px solid ${themedPalette.line};
  .text {
    min-width: 0;
  }
  transition: opacity 0.3s var(--ease), filter 0.3s var(--ease);
  &.greyed {
    opacity: 0.45;
    filter: grayscale(1);
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin: -10px -10px -6px 0;
  }
  .offline {
    color: ${themedPalette.partial};
  }
  .kick {
    font-size: 13px;
    font-weight: 600;
    color: ${themedPalette.mute};
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    em {
      font-style: normal;
      color: ${themedPalette.ink};
    }
  }
  h3 {
    font-size: 22px;
    margin: 6px 0;
    overflow-wrap: anywhere;
    ${media.hover} {
      a:hover {
        color: ${themedPalette.cite};
      }
    }
  }
  .dek {
    margin: 0;
    color: ${themedPalette.ink2};
    font-size: 15px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .sources {
    margin: 10px 0 8px;
  }
  .art {
    display: block;
    border-radius: 6px;
    overflow: hidden;
    background: ${themedPalette.soft};
    align-self: start;
  }
  ${media.phone} {
    grid-template-columns: ${(p: { hasImage: boolean }) => (p.hasImage ? 'minmax(0, 1fr) 96px' : 'minmax(0, 1fr)')};
    gap: 14px;
    h3 {
      font-size: 19px;
    }
    .dek {
      display: none;
    }
  }
`;

const SkeletonBlock = styled(ArticleCardBlock)`
  .line {
    display: flex;
    font-size: 15px;
  }
  .thumbnail-skeleton-wrapper {
    width: 100%;
    padding-top: 71.4%;
    position: relative;
    .skeleton {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
    }
  }
`;

export default React.memo(FlatArticleCard);
