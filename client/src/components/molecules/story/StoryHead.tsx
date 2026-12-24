import React, { useState } from 'react';
import styled from 'styled-components';
import RatioImage from '@/components/atoms/RatioImage';
import { OutletSources } from '@/components/atoms/OutletChip';
import { themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import { Story } from '@/types/story';
import { cardDate } from '@/utils/date';
import { categoryLabel, plural } from '@/lib/labels';
import { storyDek } from '@/lib/stories';
import { Kicker } from './StoryParts';

export type StoryHeadProps = {
  story: Story;
  /** Overrides the description taken from the articles. */
  dek?: string;
};

function StoryHead({ story, dek }: StoryHeadProps) {
  const [broken, setBroken] = useState<string | null>(null);
  const text = dek ?? storyDek(story);
  return (
    <Head>
      <Kicker>
        <em>{categoryLabel(story.category)}</em>
        {story.updatedAt && <span>Updated {cardDate(story.updatedAt).replace(/^Just Now$/, 'just now')}</span>}
        <span>{plural(story.articles.length, 'source')}</span>
      </Kicker>
      <h1>{story.title}</h1>
      {text && <p className="dek">{text}</p>}
      <div className="meta">
        <OutletSources
          articles={story.articles}
          show={4}
          linkChips
          onMore={() => document.getElementById('sources')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        />
      </div>
      {story.image && story.image !== broken && (
        <div className="art">
          <RatioImage widthRatio={1.9} heightRatio={1} src={story.image} alt="" onError={() => setBroken(story.image ?? null)} />
        </div>
      )}
    </Head>
  );
}

const Head = styled.div`
  h1 {
    font-size: clamp(30px, 1.1rem + 2.2vw, 48px);
    line-height: 1.04;
    margin: 10px 0 14px;
    overflow-wrap: anywhere;
  }
  .dek {
    margin: 0;
    font-size: 19px;
    color: ${themedPalette.ink2};
    max-width: 62ch;
  }
  .meta {
    margin: 18px 0 22px;
  }
  .art {
    border-radius: 6px;
    overflow: hidden;
    background: ${themedPalette.soft};
  }
  ${media.phone} {
    .dek {
      font-size: 17px;
    }
  }
`;

export default React.memo(StoryHead);
