import styled from 'styled-components';
import { Link } from 'react-router-dom';
import { themedPalette } from '@/styles/themes';

export const IconLink = styled(Link)`
  width: 44px;
  height: 44px;
  flex: none;
  display: grid;
  place-items: center;
  border-radius: 12px;
  color: ${themedPalette.ink};
  &:hover,
  &:visited {
    color: ${themedPalette.ink};
  }
  &:hover {
    background: ${themedPalette.soft};
  }
  svg {
    width: 22px;
    height: 22px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
`;

function HeaderSearchButton() {
  return (
    <IconLink to="/search" aria-label="Search" title="Search">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
    </IconLink>
  );
}

export default HeaderSearchButton;
