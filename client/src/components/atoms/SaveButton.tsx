import React from 'react';
import styled, { keyframes } from 'styled-components';
import useReader from '@/hooks/useReader';
import { canSave } from '@/lib/reader';
import { themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import { StoryView } from '@/types/story';

export type SaveButtonProps = {
  story: StoryView;
  /** Show "Save" / "Saved" next to the icon. */
  withLabel?: boolean;
  className?: string;
};

const Bookmark = ({ filled }: { filled: boolean }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path
      d="M6 4h12v16l-6-4-6 4z"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  </svg>
);

/** Bookmark toggle; a saved story is kept on this device for offline reading. */
function SaveButton({ story, withLabel, className }: SaveButtonProps) {
  const { isSaved, toggleSave } = useReader();
  if (!canSave(story)) return null;
  const saved = isSaved(story.id);
  const label = saved ? 'Saved' : 'Save';

  return (
    <Button
      type="button"
      className={`${withLabel ? 'labelled' : ''} ${saved ? 'on' : ''} ${className || ''}`}
      aria-pressed={saved}
      aria-label={withLabel ? undefined : `${saved ? 'Remove from saved' : 'Save for offline'}: ${story.title}`}
      title={saved ? 'Saved for offline. Tap to remove.' : 'Save for offline reading'}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleSave(story);
      }}
    >
      <Bookmark filled={saved} />
      {withLabel && <span>{label}</span>}
    </Button>
  );
}

// A small settle when a story is kept, so the change reads at a glance.
const settle = keyframes`
  from { transform: scale(0.72); }
  to { transform: scale(1); }
`;

export const Button = styled.button`
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: none;
  color: ${themedPalette.mute};
  font: inherit;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: color 0.2s var(--ease), background 0.2s var(--ease);
  &.on {
    color: ${themedPalette.cite};
  }
  &.on svg {
    animation: ${settle} 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  }
  &.labelled {
    padding: 0 16px 0 12px;
    border: 1px solid ${themedPalette.border2};
    color: ${themedPalette.ink};
  }
  &.labelled.on {
    border-color: ${themedPalette.cite};
    color: ${themedPalette.cite};
    background: ${themedPalette.cite_bg};
  }
  ${media.hover} {
    &:hover {
      background: ${themedPalette.soft};
    }
  }
  &:focus-visible {
    outline: 2px solid ${themedPalette.cite};
    outline-offset: 2px;
  }
`;

export default React.memo(SaveButton);
