import { useCallback, useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { useSelector } from 'react-redux';
import MainResponsive from '@/components/atoms/MainResponsive';
import useHeader from '@/hooks/useHeader';
import useAuth from '@/hooks/useAuth';
import useToggle from '@/hooks/useToggle';
import { RootState } from '@/store';
import media from '@/styles/media';
import HeaderLogo from './HeaderLogo';
import HeaderTab from './HeaderTab';
import HeaderSearchButton from './HeaderSearchButton';
import HeaderAskButton from './HeaderAskButton';
import HeaderAffectedButton from './HeaderAffectedButton';
import HeaderBoardButton from './HeaderBoardButton';
import HeaderDataButton from './HeaderDataButton';
import HeaderThemeButton from './HeaderThemeButton';
import HeaderUserIcon from './HeaderUserIcon';
import HeaderUserMenu from './HeaderUserMenu';

function HeaderDock() {
  const { user, isAuthorized, validating } = useAuth();
  const { onLogin, onLogout } = useHeader();
  const [isAccount, setHasAccount] = useState("");
  const [userMenu, toggleUserMenu] = useToggle(false);
  const ref = useRef<HTMLDivElement>(null);
  const themeReady = useSelector(
    (state: RootState) => state.theme.systemTheme !== 'not-ready',
  );

  const onOutsideClick = useCallback(
    (e: React.MouseEvent) => {
      if (!ref.current) return;
      if (ref.current.contains(e.target as any)) return;
      toggleUserMenu();
    },
    [toggleUserMenu],
  );

  const closeUserMenu = useCallback(() => {
    if (userMenu) toggleUserMenu();
  }, [userMenu, toggleUserMenu]);

  useEffect(() => {
    if (!validating) {
      setHasAccount(isAuthorized ? "has" : "none");
    }
  }, [validating, isAuthorized]);

  return (
    <Block>
      <HeaderLogo />
      <HeaderTab />
      <Right>
        <HeaderAskButton />
        <HeaderAffectedButton />
        <HeaderBoardButton />
        <HeaderDataButton />
        <HeaderSearchButton />
        {themeReady && <HeaderThemeButton />}
        {isAccount !== "" && (
          <div ref={ref} className="account">
            <HeaderUserIcon
              user={isAccount === "has" ? user : null}
              onClick={toggleUserMenu}
              expanded={userMenu}
            />
            <HeaderUserMenu
              guest={isAccount === "none"}
              onClose={onOutsideClick}
              onDismiss={closeUserMenu}
              onLogin={onLogin}
              onLogout={onLogout}
              visible={userMenu}
            />
          </div>
        )}
      </Right>
    </Block>
  );
}

const Block = styled(MainResponsive)`
  display: flex;
  align-items: center;
  gap: 6px;
  padding-top: 12px;
  padding-bottom: 12px;
  ${media.phone} {
    flex-wrap: wrap;
    padding-top: 8px;
    padding-bottom: 0;
    gap: 2px;
  }
`;

const Right = styled.div`
  display: flex;
  align-items: center;
  gap: 2px;
  flex: none;
  .account {
    position: relative;
  }
  ${media.phone} {
    margin-left: auto;
  }
`;

export default HeaderDock;
