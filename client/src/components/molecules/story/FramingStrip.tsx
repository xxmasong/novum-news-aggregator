import React from 'react';
import styled from 'styled-components';
import { fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import { FramingTone, Story } from '@/types/story';
import OutletChip from '@/components/atoms/OutletChip';
import { Panel } from './StoryParts';

const tones: Record<FramingTone, { label: string; fg: string; bg: string }> = {
  neutral: { label: 'Neutral', fg: themedPalette.cite, bg: themedPalette.cite_bg },
  alarming: { label: 'Alarming', fg: themedPalette.clash, bg: themedPalette.clash_bg },
  positive: { label: 'Positive', fg: themedPalette.agree, bg: themedPalette.agree_bg },
  critical: { label: 'Critical', fg: themedPalette.partial, bg: themedPalette.partial_bg },
};

/** The same event under each outlet's own headline. */
function FramingStrip({ story }: { story: Story }) {
  const rows = story.framing
    .map((f) => ({ ...f, article: story.articles.find((a) => a.id === f.articleId) }))
    .filter((f) => f.article && f.headline);
  if (!rows.length) return null;

  return (
    <Panel aria-labelledby="framing-h">
      <h2 id="framing-h">How outlets framed it</h2>
      <small>Same event, different headlines.</small>
      <div>
        {rows.map((f) => {
          const tone = tones[f.tone] || tones.neutral;
          return (
            <Row key={f.articleId}>
              <OutletChip outlet={f.article!.outlet} href={f.article!.link} />
              <q>{f.headline}</q>
              <span className="tone" style={{ color: tone.fg, background: tone.bg }}>
                {tone.label}
              </span>
            </Row>
          );
        })}
      </div>
    </Panel>
  );
}

const Row = styled.div`
  display: grid;
  grid-template-columns: 170px minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  padding: 10px 0;
  border-top: 1px solid ${themedPalette.line};
  > a,
  > span:first-child {
    justify-self: start;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  q {
    font: 600 17px/1.3 ${fonts.serif};
    quotes: none;
    overflow-wrap: anywhere;
  }
  .tone {
    font-size: 13px;
    font-weight: 700;
    padding: 4px 9px;
    border-radius: 99px;
    white-space: nowrap;
  }
  ${media.phone} {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 6px 10px;
    > a,
    > span:first-child {
      grid-column: 1 / -1;
    }
  }
`;

export default React.memo(FramingStrip);
