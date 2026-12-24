import { useCallback, useEffect, useRef } from 'react';
import styled from 'styled-components';
import { useLocation } from 'react-router-dom';
import OutsideClickHandler from 'react-outside-click-handler';
import useToggle from '@/hooks/useToggle';
import { themedPalette } from '@/styles/themes';
import { IconLink } from './HeaderSearchButton';
import { IconButton } from './HeaderThemeButton';
import { HeaderUserMenuBlock } from './HeaderUserMenu';
import { toolsLinks } from './toolsLinks';

const icons = {
  '/ask': (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
      <path d="M9.8 9.6a2.3 2.3 0 0 1 4.4.9c0 1.5-2.2 2-2.2 3.2" />
      <path d="M12 16.6h.01" />
    </svg>
  ),
  '/affected': (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 17.5 9 12l4 3 7-8" />
      <path d="M16 7h4v4" />
      <circle cx="6" cy="6" r="2" />
    </svg>
  ),
  '/board': (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3.5" y="4" width="4.5" height="16" rx="1.5" />
      <rect x="9.75" y="4" width="4.5" height="11" rx="1.5" />
      <rect x="16" y="4" width="4.5" height="7" rx="1.5" />
    </svg>
  ),
  '/data': (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 20h16" />
      <path d="M7 16v-5" />
      <path d="M12 16V6" />
      <path d="M17 16v-8" />
    </svg>
  ),
};

function HeaderToolsMenu() {
  const { pathname } = useLocation();
  const [visible, toggle] = useToggle(false);
  const trigger = useRef<HTMLButtonElement>(null);

  const dismiss = useCallback(() => {
    if (!visible) return;
    toggle();
    trigger.current?.focus();
  }, [visible, toggle]);

  const onOutsideClick = useCallback(
    (event: React.MouseEvent) => {
      if (trigger.current?.contains(event.target as Node)) return;
      dismiss();
    },
    [dismiss],
  );

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [visible, dismiss]);

  return (
    <div>
      <IconButton
        ref={trigger}
        type="button"
        aria-label="Tools"
        title="Tools"
        aria-haspopup="menu"
        aria-expanded={visible}
        aria-controls="header-tools-menu"
        onClick={visible ? dismiss : toggle}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      </IconButton>
      {visible && (
        <OutsideClickHandler onOutsideClick={onOutsideClick}>
          <Panel>
            <div className="menu-wrapper" id="header-tools-menu" role="menu" aria-label="Tools">
              {toolsLinks.map(({ path, label, hint }) => (
                <ToolLink
                  key={path}
                  to={path}
                  role="menuitem"
                  aria-current={pathname === path ? 'page' : undefined}
                  onClick={dismiss}
                >
                  {icons[path]}
                  <span>
                    {label}
                    <small>{hint}</small>
                  </span>
                </ToolLink>
              ))}
            </div>
          </Panel>
        </OutsideClickHandler>
      )}
    </div>
  );
}

const Panel = styled(HeaderUserMenuBlock)`
  && > .menu-wrapper {
    width: 22rem;
  }
`;

const ToolLink = styled(IconLink)`
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: auto;
  min-height: 44px;
  padding: 8px 12px;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  &&,
  &&:any-link {
    text-decoration: none;
  }
  svg {
    flex: none;
  }
  small {
    display: block;
    font-size: 13px;
    font-weight: 400;
    line-height: 1.45;
    color: ${themedPalette.mute};
  }
`;

export default HeaderToolsMenu;
