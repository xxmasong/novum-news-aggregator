import * as React from 'react';
import styled from 'styled-components';
import { Link } from 'react-router-dom';
import OutsideClickHandler from 'react-outside-click-handler';
import { themedPalette } from '@/styles/themes';
import media from '@/styles/media';

interface HeaderUserMenuProps {
  /** Clicks outside the menu. */
  onClose: (e: React.MouseEvent<HTMLElement, MouseEvent>) => void;
  /** Closes the menu after an item is chosen. */
  onDismiss: () => void;
  onLogout: () => void;
  onLogin: () => void;
  /** Not signed in to a Novum account (the site itself is already open). */
  guest: boolean;
  visible: boolean;
}

const HeaderUserMenu: React.FC<HeaderUserMenuProps> = ({
  onClose,
  onDismiss,
  onLogout,
  onLogin,
  guest,
  visible,
}) => {
  if (!visible) return null;

  return (
    <OutsideClickHandler onOutsideClick={onClose}>
      <HeaderUserMenuBlock>
        <div className="menu-wrapper" role="menu">
          {guest ? (
            <>
              <p className="menu-note">
                Your feed, follows and saved stories work without an account. They stay on this device.
              </p>
              <WrapperLink to="/saved" role="menuitem" onClick={onDismiss}>
                <HeaderUserMenuItemBlock>Saved and following</HeaderUserMenuItemBlock>
              </WrapperLink>
              <HeaderUserMenuItemBlock
                as="button"
                type="button"
                role="menuitem"
                onClick={() => {
                  onDismiss();
                  onLogin();
                }}
              >
                Sign in to sync across devices
              </HeaderUserMenuItemBlock>
            </>
          ) : (
            <>
              <WrapperLink to="/saved" role="menuitem" onClick={onDismiss}>
                <HeaderUserMenuItemBlock>Saved and following</HeaderUserMenuItemBlock>
              </WrapperLink>
              <WrapperLink to="/account" role="menuitem" onClick={onDismiss}>
                <HeaderUserMenuItemBlock>Settings</HeaderUserMenuItemBlock>
              </WrapperLink>
              <HeaderUserMenuItemBlock
                as="button"
                type="button"
                role="menuitem"
                onClick={() => {
                  onDismiss();
                  onLogout();
                }}
              >
                Sign out
              </HeaderUserMenuItemBlock>
            </>
          )}
        </div>
      </HeaderUserMenuBlock>
    </OutsideClickHandler>
  );
};

export const HeaderUserMenuBlock = styled.div`
  position: absolute;
  top: 100%;
  margin-top: 6px;
  right: 0;
  > .menu-wrapper {
    position: relative;
    z-index: 5;
    width: 15rem;
    max-width: calc(100vw - 32px);
    .menu-note {
      margin: 0;
      padding: 8px 12px 6px;
      font-size: 13px;
      line-height: 1.45;
      color: ${themedPalette.mute};
    }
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
