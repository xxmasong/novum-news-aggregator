import { Fragment, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import styled from 'styled-components';
import HeaderDock from './HeaderDock';
import OpaqueLayer from '@/components/atoms/OpaqueLayer';
import AuthModalContainer from '@/components/organisms/auth/AuthModalContainer';
import { RootState } from '@/store';
import { getScrollTop } from '@/utils/utils';
import { themedPalette } from '@/styles/themes';

function Header() {
  const layer = useSelector((state: RootState) => state.core.layer);
  const [hidden, setHidden] = useState(false);
  const last = useRef(0);

  // Slides away while reading down the page and comes back on the way up,
  // so the phone screen stays content first.
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const top = getScrollTop();
        const delta = top - last.current;
        if (top < 64) setHidden(false);
        else if (delta > 6) setHidden(true);
        else if (delta < -6) setHidden(false);
        last.current = top;
      });
    };
    document.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <Fragment>
      <OpaqueLayer visible={layer} />
      <AuthModalContainer />
      <Sticky
        className={hidden ? 'is-hidden' : ''}
        onFocusCapture={() => setHidden(false)}
      >
        <HeaderDock />
      </Sticky>
    </Fragment>
  );
}

const Sticky = styled.header`
  position: sticky;
  top: 0;
  z-index: 10;
  background: ${themedPalette.paper};
  border-bottom: 1px solid ${themedPalette.ink};
  transition: transform 0.35s var(--ease);
  &.is-hidden {
    transform: translateY(-100%);
  }
`;

export default Header;
