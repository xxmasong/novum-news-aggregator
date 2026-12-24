import * as React from 'react';
import styled from 'styled-components';
import { Link } from 'react-router-dom';
import OutsideClickHandler from 'react-outside-click-handler';
import { themedPalette } from '@/styles/themes';
import media from '@/styles/media';

interface HeaderUserMenuProps {
  onClose: (e: React.MouseEvent<HTMLElement, MouseEvent>) => void;
  onLogout: () => void;
  visible: boolean;
}

const HeaderUserMenu: React.FC<HeaderUserMenuProps> = ({
  onClose,
  onLogout,
  visible,
}) => {
  if (!visible) return null;
  
  return (
    <OutsideClickHandler onOutsideClick={onClose}>
      <HeaderUserMenuBlock onClick={onClose}>
        <div className="menu-wrapper" role="menu">
          <WrapperLink to="/account" role="menuitem">
            <HeaderUserMenuItemBlock>
              Settings
            </HeaderUserMenuItemBlock>
          </WrapperLink>
          <HeaderUserMenuItemBlock as="button" type="button" role="menuitem" onClick={onLogout}>
            Sign out
          </HeaderUserMenuItemBlock>
        </div>
      </HeaderUserMenuBlock>
    </OutsideClickHandler>
  );
};

const HeaderUserMenuBlock = styled.div`
  position: absolute;
  top: 100%;
  margin-top: 6px;
  right: 0;
  > .menu-wrapper {
    position: relative;
    z-index: 5;
    width: 11rem;
    padding: 6px;
    border-radius: 14px;
    border: 1px solid ${themedPalette.line};
    background: ${themedPalette.paper};
    box-shadow: 0 20px 40px -24px rgba(0, 0, 0, 0.4);
    .mobile-only {
      display: none;
      ${media.medium} {
        display: block;
      }
    }
  }
`;

const WrapperLink = styled(Link)`
  display: block;
  color: inherit;
  text-decoration: none;
`;

const HeaderUserMenuItemBlock = styled.div`
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 44px;
  padding: 0 12px;
  border: 0;
  border-radius: 10px;
  background: none;
  font: inherit;
  font-size: 15px;
  font-weight: 600;
  text-align: left;
  color: ${themedPalette.ink};
  cursor: pointer;
  &:hover {
    background: ${themedPalette.soft};
  }
`;

export default HeaderUserMenu;
