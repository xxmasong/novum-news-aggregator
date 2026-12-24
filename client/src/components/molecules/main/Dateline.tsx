import React from 'react';
import styled from 'styled-components';
import format from 'date-fns/format';
import { themedPalette } from '@/styles/themes';
import { StoryView } from '@/types/story';
import { outletCount } from '@/lib/stories';
import { plural } from '@/lib/labels';

export type DatelineProps = {
  stories: StoryView[];
  loading?: boolean;
};

function Dateline({ stories, loading }: DatelineProps) {
  const outlets = outletCount(stories);
  return (
    <Block>
      <time dateTime={format(new Date(), 'yyyy-MM-dd')}>{format(new Date(), 'EEEE, MMM d')}</time>
      <span aria-live="polite">
        {stories.length > 0
          ? `${plural(stories.length, 'story', 'stories')} from ${plural(outlets, 'outlet')}`
          : loading
            ? 'Loading today’s stories…'
            : ''}
      </span>
    </Block>
  );
}

const Block = styled.div`
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px 12px;
  padding: 8px 0;
  margin-bottom: 24px;
  font-size: 13px;
  color: ${themedPalette.mute};
  border-bottom: 1px solid ${themedPalette.line};
`;

export default React.memo(Dateline);
