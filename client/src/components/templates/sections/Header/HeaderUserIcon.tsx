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
      aria-label={`Account${user?.name ? `: ${user.name}` : ''}`}
      aria-haspopup="menu"
      aria-expanded={!!expanded}
    >
      <span aria-hidden="true">{initials(user)}</span>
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
