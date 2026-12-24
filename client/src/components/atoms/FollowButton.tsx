import React from 'react';
import useReader from '@/hooks/useReader';
import { FollowKind, followLabel } from '@/lib/reader';
import { Button } from './SaveButton';

export type FollowButtonProps = {
  kind: FollowKind;
  value: string;
  /** Overrides the name shown, e.g. "Top stories". */
  label?: string;
  className?: string;
};

const Plus = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path
      d={on ? 'M5 12.5l4.5 4.5L19 7.5' : 'M12 5v14M5 12h14'}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** "Follow Technology" / "Following Technology"; works without an account. */
function FollowButton({ kind, value, label, className }: FollowButtonProps) {
  const { isFollowing, toggleFollow } = useReader();
  const on = isFollowing(kind, value);
  const name = label || followLabel({ kind, value });

  return (
    <Button
      type="button"
      className={`labelled ${on ? 'on' : ''} ${className || ''}`}
      aria-pressed={on}
      title={on ? `Stop following ${name}` : `Show ${name} in your Following feed`}
      onClick={() => toggleFollow(kind, value)}
    >
      <Plus on={on} />
      <span>{on ? `Following ${name}` : `Follow ${name}`}</span>
    </Button>
  );
}

export default React.memo(FollowButton);
