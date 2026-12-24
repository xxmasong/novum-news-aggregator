import React from 'react';
import styled from 'styled-components';
import format from 'date-fns/format';
import { themedPalette } from '@/styles/themes';
import { Story } from '@/types/story';
import { Cites, Panel } from './StoryParts';

export type TimelineProps = {
  story: Story;
  active?: string | null;
  onCite?: (id: string) => void;
};

const when = (at: string) => {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return { label: at, iso: undefined };
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return {
    label: format(date, sameYear ? 'MMM d' : 'MMM yyyy'),
    iso: date.toISOString(),
  };
};

/** How the story moved, oldest first. */
function Timeline({ story, active, onCite }: TimelineProps) {
  const entries = story.timeline.filter((t) => t.text);
  if (!entries.length) return null;

  return (
    <Panel aria-labelledby="timeline-h">
      <h2 id="timeline-h">Timeline</h2>
      <small>How the story moved.</small>
      <List>
        {entries.map((t, i) => {
          const { label, iso } = when(t.at);
          return (
            <li key={i}>
              <time dateTime={iso}>{label}</time>
              <span aria-hidden="true" />
              <p>
                {t.text}
                <Cites story={story} cites={t.cites} active={active} onCite={onCite} />
              </p>
            </li>
          );
        })}
      </List>
    </Panel>
  );
}

const List = styled.ol`
  list-style: none;
  margin: 0;
  padding: 0;
  li {
    display: grid;
    grid-template-columns: 64px 18px minmax(0, 1fr);
    gap: 10px;
    font-size: 15px;
  }
  time {
    font-weight: 700;
    font-size: 13px;
    color: ${themedPalette.mute};
    padding-top: 2px;
  }
  li > span {
    position: relative;
  }
  li > span::before {
    content: '';
    position: absolute;
    left: 5px;
    top: 6px;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: ${themedPalette.ink};
  }
  li > span::after {
    content: '';
    position: absolute;
    left: 9px;
    top: 16px;
    bottom: -6px;
    width: 1px;
    background: ${themedPalette.line};
  }
  li:last-child > span::after {
    display: none;
  }
  p {
    margin: 0;
    padding-bottom: 16px;
  }
`;

export default React.memo(Timeline);
