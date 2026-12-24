import React from 'react';
import styled from 'styled-components';
import { fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import { Story } from '@/types/story';

/** Grid for the story and article pages: reading column plus side panel. */
export const StoryLayout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 40px;
  padding-top: 24px;
  padding-bottom: 40px;
  ${media.tablet} {
    grid-template-columns: minmax(0, 1fr);
  }
  ${media.phone} {
    padding-top: 16px;
  }
`;

export const Panel = styled.section`
  border-radius: 16px;
  padding: 22px;
  background: ${themedPalette.soft};
  margin-top: 24px;
  h2 {
    margin: 0 0 6px;
    font-size: 26px;
  }
  > small,
  .panel-note {
    display: block;
    color: ${themedPalette.mute};
    font-size: 13px;
    margin-bottom: 14px;
  }
  ${media.phone} {
    padding: 16px;
    margin-left: -4px;
    margin-right: -4px;
  }
`;

export const Kicker = styled.div`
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
`;

/** Article number in the story, from 1, as the brief and source list show it. */
export const citeNumber = (story: Pick<Story, 'articles'>, id: string) =>
  story.articles.findIndex((a) => a.id === id) + 1;

export type CitesProps = {
  story: Story;
  cites: string[];
  active?: string | null;
  onCite?: (id: string) => void;
};

/** Numbered citation buttons; each one highlights its source. */
export function Cites({ story, cites, active, onCite }: CitesProps) {
  const known = cites.filter((id, i) => cites.indexOf(id) === i && citeNumber(story, id) > 0);
  if (!known.length) return null;
  return (
    <>
      {known.map((id) => {
        const n = citeNumber(story, id);
        const article = story.articles[n - 1];
        return (
          <CiteButton
            key={id}
            type="button"
            className={active === id ? 'on' : ''}
            aria-pressed={active === id}
            aria-controls={`src-${n}`}
            aria-label={`Source ${n}: ${article.outlet}`}
            title={`${article.outlet}: ${article.title}`}
            onClick={() => onCite?.(id)}
          >
            {n}
          </CiteButton>
        );
      })}
    </>
  );
}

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

/** Outlet names for a list of article ids, e.g. "Outlet A, Outlet B". */
export const outletsFor = (story: Pick<Story, 'articles'>, cites: string[]) =>
  Array.from(
    new Set(
      cites
        .map((id) => story.articles.find((a) => a.id === id)?.outlet)
        .filter((o): o is string => !!o),
    ),
  ).join(', ');

export const MethodLabel = styled.span`
  display: inline-flex;
  align-items: center;
  min-height: 24px;
  padding: 0 9px;
  margin-left: 8px;
  border-radius: 99px;
  background: ${themedPalette.paper};
  border: 1px solid ${themedPalette.line};
  color: ${themedPalette.ink2};
  font: 600 12px/1 ${fonts.sans};
  vertical-align: middle;
`;

export default React.memo(Cites);
