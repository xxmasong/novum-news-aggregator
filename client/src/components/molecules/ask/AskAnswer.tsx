import React from 'react';
import styled, { keyframes } from 'styled-components';
import { fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import { Cited } from '@/types/story';
import { AskSource } from '@/types/ask';
import { plural } from '@/lib/labels';
import { Panel } from '@/components/molecules/story/StoryParts';

export type AskAnswerProps = {
  sentences: Cited[];
  sources: AskSource[];
  active: string | null;
  onCite: (id: string) => void;
};

/** The answer, one cited sentence per line. */
function AskAnswer({ sentences, sources, active, onCite }: AskAnswerProps) {
  const outlets = new Set(
    sentences.flatMap((s) => s.cites).map((id) => sources.find((a) => a.id === id)?.outlet).filter(Boolean),
  ).size;

  return (
    <AnswerPanel aria-labelledby="ask-answer-h">
      <h2 id="ask-answer-h">Answer</h2>
      <small>
        From {plural(outlets, 'outlet')} in Novum's last three days of news. Tap a number to see its source.
      </small>
      {sentences.map((s, i) => (
        <p key={i} style={{ animationDelay: `${i * 70}ms` }}>
          {s.text}
          {s.cites.map((id) => {
            const n = sources.findIndex((a) => a.id === id) + 1;
            if (n < 1) return null;
            const source = sources[n - 1];
            return (
              <CiteButton
                key={id}
                type="button"
                className={active === id ? 'on' : ''}
                aria-pressed={active === id}
                aria-controls={`ask-src-${n}`}
                aria-label={`Source ${n}: ${source.outlet}`}
                title={`${source.outlet}: ${source.title}`}
                onClick={() => onCite(id)}
              >
                {n}
              </CiteButton>
            );
          })}
        </p>
      ))}
    </AnswerPanel>
  );
}

// Each line settles in after the one before it, so the answer reads as it arrives.
const rise = keyframes`
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: none; }
`;

const AnswerPanel = styled(Panel)`
  margin-top: 24px;
  p {
    margin: 0 0 10px;
    font: 500 19px/1.6 ${fonts.serif};
    letter-spacing: -0.005em;
    animation: ${rise} 0.4s cubic-bezier(0.16, 1, 0.3, 1) both;
  }
  @media (prefers-reduced-motion: reduce) {
    p {
      animation: none;
    }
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

const CiteButton = styled.button`
  position: relative;
  display: inline-grid;
  place-items: center;
  min-width: 22px;
  height: 22px;
  padding: 0 5px;
  margin-left: 3px;
  border: 0;
  border-radius: 6px;
  background: ${themedPalette.cite_bg};
  color: ${themedPalette.cite};
  font: 700 12px/1 ${fonts.sans};
  vertical-align: 3px;
  cursor: pointer;
  transition: background-color 0.2s var(--ease), color 0.2s var(--ease);
  &::after {
    content: '';
    position: absolute;
    inset: -11px -4px;
  }
  &:hover,
  &.on {
    background: ${themedPalette.cite};
    color: ${themedPalette.paper};
  }
`;

export default React.memo(AskAnswer);
