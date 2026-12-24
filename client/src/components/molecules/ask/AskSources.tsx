import React, { useEffect, useState } from 'react';
import styled from 'styled-components';
import { Link } from 'react-router-dom';
import { fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import { AskSource } from '@/types/ask';
import { cardDate } from '@/utils/date';

export type AskSourcesProps = {
  title: string;
  sources: AskSource[];
  /** The source a citation asked for; it scrolls into view and flashes. */
  highlight: { id: string; seq: number } | null;
};

/** Numbered source cards, in the order the answer cites them. */
function AskSources({ title, sources, highlight }: AskSourcesProps) {
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    if (!highlight) return;
    const n = sources.findIndex((a) => a.id === highlight.id) + 1;
    const card = document.getElementById(`ask-src-${n}`);
    if (!card) return;
    setFlash(highlight.id);
    card.scrollIntoView({ block: 'nearest', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    const timer = window.setTimeout(() => setFlash(null), 1400);
    return () => window.clearTimeout(timer);
  }, [highlight, sources]);

  if (!sources.length) return null;

  return (
    <Block aria-labelledby="ask-src-h">
      <h2 id="ask-src-h">{title}</h2>
      <ol>
        {sources.map((a, i) => (
          <li key={a.id} id={`ask-src-${i + 1}`} className={flash === a.id ? 'flash' : ''}>
            <b aria-hidden="true">{i + 1}</b>
            <div>
              <small>
                {a.outlet}
                {a.publishedAt && ` · ${cardDate(a.publishedAt)}`}
              </small>
              <a href={a.link} target="_blank" rel="noopener noreferrer">
                {a.title}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              {a.description && <p>{a.description}</p>}
              {a.storyId && (
                <Link className="story" to={`/story/${encodeURIComponent(a.storyId)}`}>
                  Full story
                </Link>
              )}
            </div>
          </li>
        ))}
      </ol>
    </Block>
  );
}

const Block = styled.section`
  margin-top: 28px;
  h2 {
    margin: 0 0 12px;
    font: 600 12px/1.3 ${fonts.sans};
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: ${themedPalette.mute};
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  ol {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    gap: 12px;
    padding: 16px;
    border: 1px solid ${themedPalette.line};
    border-radius: 14px;
    scroll-margin: 90px 0 24px;
    transition: background-color 0.4s var(--ease), border-color 0.4s var(--ease);
    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
    &.flash {
      background: ${themedPalette.cite_bg};
      border-color: ${themedPalette.cite};
    }
  }
  b {
    flex: none;
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 7px;
    background: ${themedPalette.cite_bg};
    color: ${themedPalette.cite};
    font: 700 13px/1 ${fonts.sans};
  }
  li > div {
    min-width: 0;
    display: grid;
    gap: 4px;
    align-content: start;
  }
  small {
    color: ${themedPalette.mute};
    font: 600 13px/1.3 ${fonts.sans};
  }
  a {
    text-decoration: none;
    color: ${themedPalette.ink};
  }
  a[target] {
    font: 600 17px/1.35 ${fonts.serif};
    &:hover {
      color: ${themedPalette.cite};
    }
  }
  p {
    margin: 0;
    color: ${themedPalette.ink2};
    font-size: 14px;
    line-height: 1.5;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .story {
    justify-self: start;
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    margin: -4px 0 -12px;
    color: ${themedPalette.cite};
    font: 600 14px/1 ${fonts.sans};
  }
  ${media.phone} {
    ol {
      grid-template-columns: minmax(0, 1fr);
    }
    li {
      padding: 14px;
    }
  }
`;

export default React.memo(AskSources);
