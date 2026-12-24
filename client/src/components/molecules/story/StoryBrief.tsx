import React from 'react';
import styled from 'styled-components';
import { fonts } from '@/styles/themes';
import media from '@/styles/media';
import { Story } from '@/types/story';
import { plural } from '@/lib/labels';
import { Cites, MethodLabel, Panel } from './StoryParts';

export type StoryBriefProps = {
  story: Story;
  active?: string | null;
  onCite?: (id: string) => void;
};

/** The cited brief; hidden until the server has one. */
function StoryBrief({ story, active, onCite }: StoryBriefProps) {
  const sentences = story.brief?.sentences.filter((s) => s.text) || [];
  if (!story.brief || !sentences.length) return null;
  const extractive = story.brief.method === 'extractive';
  const outlets = new Set(story.articles.map((a) => a.outlet)).size;

  return (
    <BriefPanel aria-labelledby="brief-h">
      <h2 id="brief-h">
        Story brief
        {extractive && <MethodLabel>From the articles</MethodLabel>}
      </h2>
      <small>
        {extractive
          ? `Lines taken as written from the articles' own summaries, from ${plural(outlets, 'outlet')}.`
          : `Built from ${plural(outlets, 'outlet')}.`}{' '}
        Tap a number to see where a line came from.
      </small>
      {sentences.map((s, i) => (
        <p key={i}>
          {s.text}
          <Cites story={story} cites={s.cites} active={active} onCite={onCite} />
        </p>
      ))}
    </BriefPanel>
  );
}

const BriefPanel = styled(Panel)`
  p {
    margin: 0 0 10px;
    font: 500 19px/1.6 ${fonts.serif};
  }
  p:last-child {
    margin-bottom: 0;
  }
  ${media.phone} {
    p {
      font-size: 17px;
    }
  }
`;

export default React.memo(StoryBrief);
