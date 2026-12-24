import React from 'react';
import styled from 'styled-components';
import { fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import { Story } from '@/types/story';
import { cardDate } from '@/utils/date';
import { plainText, storyDek } from '@/lib/stories';
import { Panel } from './StoryParts';

export type SourceCoverageProps = {
  story: Story;
};

/**
 * What each outlet wrote, with a clear way out to the original, for stories
 * that have no brief yet (most often a story only one outlet has covered).
 */
function SourceCoverage({ story }: SourceCoverageProps) {
  const seen = new Set<string>();
  const articles = story.articles.filter((a) => {
    if (!a.link || seen.has(a.link)) return false;
    seen.add(a.link);
    return true;
  });
  if (!articles.length) return null;
  const single = new Set(articles.map((a) => a.outlet)).size === 1;
  const headDek = storyDek(story);

  return (
    <CoveragePanel aria-labelledby="coverage-h">
      <h2 id="coverage-h">{single ? `Reported by ${articles[0].outlet}` : 'What each outlet reports'}</h2>
      <small>
        {single
          ? 'Only one outlet has covered this so far. A brief and an agreement check appear once a second outlet reports it.'
          : 'A brief that compares these reports is on its way. Until then, here is what each outlet says.'}
      </small>
      <ol>
        {articles.map((a) => {
          const text = plainText(a.description);
          return (
            <li key={a.id}>
              <div className="who">
                <strong>{a.outlet}</strong>
                {a.publishedAt && <span>{cardDate(a.publishedAt)}</span>}
              </div>
              {(!single || a.title !== story.title) && <h3>{a.title}</h3>}
              {text && !(single && text === headDek) && <p>{text}</p>}
              <a className="read" href={a.link} target="_blank" rel="noopener noreferrer">
                Read at {a.outlet}
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M7 17 17 7M9 7h8v8" />
                </svg>
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          );
        })}
      </ol>
    </CoveragePanel>
  );
}

const CoveragePanel = styled(Panel)`
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 18px;
  }
  li + li {
    padding-top: 18px;
    border-top: 1px solid ${themedPalette.line};
  }
  .who {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    font-size: 13px;
    color: ${themedPalette.mute};
    strong {
      color: ${themedPalette.ink};
    }
  }
  h3 {
    margin: 6px 0 0;
    font: 600 19px/1.3 ${fonts.serif};
  }
  p {
    margin: 8px 0 0;
    font: 500 18px/1.6 ${fonts.serif};
    color: ${themedPalette.ink2};
  }
  .read {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    margin-top: 10px;
    padding: 0 16px;
    border-radius: 12px;
    background: ${themedPalette.ink};
    color: ${themedPalette.paper};
    font-weight: 600;
    font-size: 15px;
    text-decoration: none;
    svg {
      width: 16px;
      height: 16px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  ${media.phone} {
    p {
      font-size: 17px;
    }
    .read {
      width: 100%;
      justify-content: center;
    }
  }
`;

export default React.memo(SourceCoverage);
