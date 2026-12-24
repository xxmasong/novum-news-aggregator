import styled from 'styled-components';
import { Link } from 'react-router-dom';
import { fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';

function HeaderLogo() {
  return (
    <HeaderLogoBlock to="/" aria-label="Novum, top stories">
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="currentColor" />
        <path
          d="M9 23V9l14 14V9"
          style={{ stroke: themedPalette.paper }}
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      Novum
    </HeaderLogoBlock>
  );
}

const HeaderLogoBlock = styled(Link)`
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
  min-height: 44px;
  margin-right: 16px;
  font: 700 30px/1 ${fonts.serif};
  letter-spacing: -0.03em;
  color: ${themedPalette.ink};
  &:hover,
  &:visited {
    color: ${themedPalette.ink};
  }
  svg {
    width: 30px;
    height: 30px;
    flex: none;
  }
  ${media.phone} {
    font-size: 26px;
    margin-right: auto;
    svg {
      width: 26px;
      height: 26px;
    }
  }
`;

export default HeaderLogo;
