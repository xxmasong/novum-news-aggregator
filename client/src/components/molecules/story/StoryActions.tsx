import React from 'react';
import styled from 'styled-components';
import SaveButton from '@/components/atoms/SaveButton';
import FollowButton from '@/components/atoms/FollowButton';
import { categoryLabel } from '@/lib/labels';
import { StoryView } from '@/types/story';
import { themedPalette } from '@/styles/themes';

export type StoryActionsProps = {
  story: StoryView;
  /** Shown when the page is the saved copy, e.g. after the outlets' articles expired. */
  savedCopy?: boolean;
};

/** Save for offline and follow the story's topic. */
function StoryActions({ story, savedCopy }: StoryActionsProps) {
  const followable = story.category && story.category !== 'top';
  return (
    <Row>
      <SaveButton story={story} withLabel />
      {followable && <FollowButton kind="category" value={story.category} label={categoryLabel(story.category)} />}
      {savedCopy && <span className="note">Your saved copy</span>}
    </Row>
  );
}

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  margin: 0 0 22px;
  .note {
    font-size: 13px;
    font-weight: 600;
    color: ${themedPalette.mute};
  }
`;

export default React.memo(StoryActions);
