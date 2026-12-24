import React, { useCallback, useState } from 'react';
import styled, { css } from 'styled-components';
import { Link } from 'react-router-dom';
import RatioImage from './RatioImage';
import SkeletonTexts from './SkeletonTexts';
import Skeleton from './Skeleton';
import AgreementBar from './AgreementBar';
import { OutletSources } from './OutletChip';
import { themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import { StoryView } from '@/types/story';
import { cardDate } from '@/utils/date';
import { agreementCounts, storyDek, storyPath } from '@/lib/stories';
import { categoryLabel } from '@/lib/labels';
import useNews from '@/hooks/useNews';
import useReader from '@/hooks/useReader';
import useOnlineStatus from '@/hooks/useOnlineStatus';
import SaveButton from './SaveButton';

export type ArticleCardProps = {
  story: StoryView;
  /** The front-page lead: bigger headline, image beside the text. */
  lead?: boolean;
  /** Greyed out; by default while offline when the story was not saved. */
  unavailable?: boolean;
  /** "Why you're seeing this", on personalized feeds. */
  reason?: string | null;
};

function ArticleCard({ story, lead, unavailable, reason }: ArticleCardProps) {
  const { openStory } = useNews();
  const { isSaved } = useReader();
  const online = useOnlineStatus();
  const greyed = unavailable ?? (!online && !isSaved(story.id));
  const to = storyPath(story);
  const dek = storyDek(story);
  const counts = agreementCounts(story);
  const onOpen = useCallback(() => openStory(story), [openStory, story]);
  const Title = lead ? 'h2' : 'h3';
  const [broken, setBroken] = useState<string | null>(null);
  const image = story.image && story.image !== broken ? story.image : null;

  return (
    <Block lead={!!lead} unavailable={greyed} textOnly={!image}>
      {image && (
        <Link to={to} onClick={onOpen} aria-label={story.title} tabIndex={-1} className="art">
          <RatioImage
            widthRatio={1.9}
            heightRatio={1}
            src={image}
            alt=""
            onError={() => setBroken(image)}
          />
        </Link>
      )}
      <div className="body">
        <div className="top">
          <div className="kick">
            {lead && <em>Lead story</em>}
            <span className={lead ? '' : 'cat'}>{categoryLabel(story.category)}</span>
            {story.updatedAt && <span>{cardDate(story.updatedAt)}</span>}
            {greyed && <span className="offline">Not saved for offline</span>}
          </div>
          <SaveButton story={story} className="save" />
        </div>
        {reason && <p className="why">{reason}</p>}
        <Title>
          <Link to={to} onClick={onOpen}>
            {story.title}
          </Link>
        </Title>
        {dek && <p className="dek">{dek}</p>}
        <OutletSources articles={story.articles} show={lead ? 3 : 2} to={to} onOpen={onOpen} />
        {counts && <AgreementBar {...counts} />}
      </div>
    </Block>
  );
}

export function ArticleCardSkeleton({ lead }: { lead?: boolean }) {
  return (
    <SkeletonBlock lead={!!lead} unavailable={false} textOnly={false} aria-hidden="true">
      <div className="art">
        <div className="skeleton-thumbnail-wrapper">
          <Skeleton className="skeleton-thumbnail" />
        </div>
      </div>
      <div className="body">
        <div className="kick">
          <Skeleton width="5rem" />
        </div>
        <h3>
          <SkeletonTexts wordLengths={[2, 4, 3, 6, 5]} />
        </h3>
        <div className="lines">
          <div className="line">
            <SkeletonTexts wordLengths={[2, 4, 3, 6, 2, 7]} useFlex />
          </div>
          <div className="line">
            <SkeletonTexts wordLengths={[3, 2]} />
          </div>
        </div>
        <Skeleton width="9rem" height="2rem" borderRadius="99px" />
      </div>
    </SkeletonBlock>
  );
}

type BlockProps = { lead: boolean; unavailable: boolean; textOnly: boolean };

const Block = styled.article<BlockProps>`
  display: grid;
  gap: 10px;
  align-content: start;
  transition: opacity 0.3s var(--ease), filter 0.3s var(--ease);
  .art {
    display: block;
    border-radius: 6px;
    overflow: hidden;
    background: ${themedPalette.soft};
  }
  .body {
    display: grid;
    gap: 10px;
    align-content: start;
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin: -10px -10px -10px 0;
  }
  .top .save {
    margin-left: auto;
  }
  .why {
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    color: ${themedPalette.cite};
  }
  .kick {
    font-size: 13px;
    font-weight: 600;
    color: ${themedPalette.mute};
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    em,
    .cat {
      font-style: normal;
      color: ${themedPalette.ink};
    }
    .offline {
      color: ${themedPalette.partial};
    }
  }
  h2,
  h3 {
    margin: 0;
    font-size: 22px;
    overflow-wrap: anywhere;
    a {
      transition: color 0.2s var(--ease);
    }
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
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  ${(props: BlockProps) =>
    props.lead &&
    css`
      grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
      gap: 24px;
      padding-bottom: 28px;
      border-bottom: 1px solid ${themedPalette.line};
      .art:only-child,
      .body:only-child {
        grid-column: 1 / -1;
      }
      .art {
        align-self: start;
      }
      h2 {
        font-size: clamp(28px, 1.2rem + 1.6vw, 40px);
        line-height: 1.08;
        display: -webkit-box;
        -webkit-line-clamp: 5;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      .dek {
        font-size: 17px;
        -webkit-line-clamp: 4;
      }
      ${media.phone} {
        grid-template-columns: minmax(0, 1fr);
        gap: 14px;
      }
    `}

  ${(props: BlockProps) =>
    props.textOnly &&
    !props.lead &&
    css`
      /* No picture: a rule on top, a bigger headline and a longer excerpt,
         so the card reads as a text story rather than a missing image. */
      padding-top: 14px;
      border-top: 3px solid ${themedPalette.ink};
      h3 {
        font-size: 26px;
        line-height: 1.15;
      }
      .dek {
        font-size: 16px;
        -webkit-line-clamp: 6;
      }
      ${media.phone} {
        h3 {
          font-size: 24px;
        }
      }
    `}

  ${(props: BlockProps) =>
    props.textOnly &&
    props.lead &&
    css`
      h2 {
        font-size: clamp(30px, 1.2rem + 2vw, 48px);
        max-width: 22ch;
      }
      .dek {
        max-width: 60ch;
      }
    `}

  ${(props: BlockProps) =>
    props.unavailable &&
    css`
      opacity: 0.45;
      filter: grayscale(1);
    `}
`;

const SkeletonBlock = styled(Block)`
  .skeleton-thumbnail-wrapper {
    width: 100%;
    padding-top: 52.6%;
    position: relative;
    .skeleton-thumbnail {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
    }
  }
  .lines {
    font-size: 15px;
    .line {
      display: flex;
    }
    .line + .line {
      margin-top: 0.3rem;
    }
  }
`;

export default React.memo(ArticleCard);
