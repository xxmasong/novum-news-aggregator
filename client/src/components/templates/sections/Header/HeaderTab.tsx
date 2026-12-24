import { useEffect, useMemo, useRef } from 'react';
import styled from 'styled-components';
import { useLocation } from 'react-router-dom';
import PlainNavLink from '@/components/atoms/PlainNavLink';
import useAuth from '@/hooks/useAuth';
import useOptions from '@/hooks/useOptions';
import { themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import { categoryLabel } from '@/lib/labels';

/**
 * Category tabs. Signed-in readers see the categories they follow; everyone
 * else sees all of them. On a phone the row scrolls sideways under the logo.
 */
function HeaderTab() {
  const location = useLocation();
  const { user } = useAuth();
  const { categories } = useOptions();
  const row = useRef<HTMLElement>(null);

  const tabs = useMemo(() => {
    const followed = user?.categories
      ? Object.entries(user.categories)
          .filter(([, on]) => on === true)
          .map(([name]) => name)
      : [];
    const all = (categories || []).map(({ name }) => name);
    return (followed.length ? followed : all).filter((name) => name && name !== 'top');
  }, [user, categories]);

  // Keep the current tab in view when the row scrolls.
  useEffect(() => {
    const active = row.current?.querySelector<HTMLElement>('.active');
    active?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [location.pathname, tabs.length]);

  return (
    <Tabs ref={row} aria-label="Categories">
      <TabItem exact to="/">
        {categoryLabel('top')}
      </TabItem>
      {tabs.map((name) => (
        <TabItem key={name} exact to={`/category/${name}`}>
          {categoryLabel(name)}
        </TabItem>
      ))}
    </Tabs>
  );
}

const Tabs = styled.nav`
  display: flex;
  gap: 2px;
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
  ${media.phone} {
    order: 3;
    flex-basis: 100%;
    margin: 0 -16px;
    padding: 0 10px;
    scroll-padding: 0 10px;
  }
`;

const TabItem = styled(PlainNavLink)`
  flex: none;
  display: flex;
  align-items: center;
  min-height: 44px;
  padding: 0 12px;
  border-radius: 10px;
  font-weight: 600;
  font-size: 14px;
  color: ${themedPalette.ink2};
  white-space: nowrap;
  transition: background-color 0.2s var(--ease), color 0.2s var(--ease);
  ${media.hover} {
    &:hover {
      background: ${themedPalette.soft};
      color: ${themedPalette.ink};
    }
  }
  &.active {
    color: ${themedPalette.ink};
    box-shadow: inset 0 -2px 0 ${themedPalette.ink};
    border-radius: 0;
  }
  ${media.tablet} {
    padding: 0 10px;
  }
`;

export default HeaderTab;
