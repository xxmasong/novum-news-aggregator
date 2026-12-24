import * as React from 'react';
import styled from 'styled-components';
import { AuthUser } from '@/types/user';
import { themedPalette } from '@/styles/themes';

export interface HeaderUserIconProps {
  user: AuthUser|null|undefined;
  onClick: (e: React.MouseEvent) => void;
  expanded?: boolean;
}

const initials = (user: AuthUser | null | undefined) => {
  const source = (user?.name || user?.email || '').trim();
  if (!source) return '?';
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join('');
};

const HeaderUserIcon: React.FC<HeaderUserIconProps> = ({ user, onClick, expanded }) => {
  return (
    <HeaderUserIconBlock
      type="button"
      onClick={onClick}
      aria-label={user ? `Account${user.name ? `: ${user.name}` : ''}` : 'Novum account'}
      title={user ? undefined : 'Novum account'}
      aria-haspopup="menu"
      aria-expanded={!!expanded}
    >
      {user ? (
        <span aria-hidden="true">{initials(user)}</span>
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21a8 8 0 0 1 16 0" />
        </svg>
      )}
    </HeaderUserIconBlock>
  );
};

const HeaderUserIconBlock = styled.button`
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border: 0;
  background: none;
  border-radius: 12px;
  cursor: pointer;
  &:hover {
    background: ${themedPalette.soft};
  }
  svg {
    width: 22px;
    height: 22px;
    fill: none;
    stroke: ${themedPalette.ink};
    stroke-width: 1.8;
    stroke-linecap: round;
  }
  span {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    background: ${themedPalette.ink};
    color: ${themedPalette.paper};
    display: grid;
    place-items: center;
    font-weight: 700;
    font-size: 13px;
  }
`;

export default HeaderUserIcon;
