import styled from 'styled-components';
import { useDispatch } from 'react-redux';
import { useCookies } from 'react-cookie';
import { themedPalette } from '@/styles/themes';
import { useTheme } from '@/hooks/useTheme';
import storage from '@/utils/storage';
import { enableLightMode, enableTheme } from '@/store/theme';

function HeaderThemeButton() {
  const [, setCookie] = useCookies(['theme']);
  const dispatch = useDispatch();
  const theme = useTheme();

  const saveToStorage = (value: 'light' | 'dark') => {
    storage.setItem('theme', value); // For CSR
    setCookie('theme', value, { path: '/' }); // For SSR
  };

  const toggle = () => {
    if (!theme) return;
    if (theme === 'dark') {
      dispatch(enableLightMode());
      saveToStorage('light');
    } else {
      dispatch(enableTheme());
      saveToStorage('dark');
    }
  };

  const isDark = theme === 'dark';
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <IconButton type="button" onClick={toggle} aria-label={label} title={label}>
      {isDark ? (
        <svg viewBox="0 0 24 24" aria-hidden="true" key="sun">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true" key="moon">
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
        </svg>
      )}
    </IconButton>
  );
}

export const IconButton = styled.button`
  width: 44px;
  height: 44px;
  flex: none;
  display: grid;
  place-items: center;
  border: 0;
  background: none;
  border-radius: 12px;
  color: ${themedPalette.ink};
  cursor: pointer;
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
    animation: spin-in 0.4s var(--ease);
  }
  @keyframes spin-in {
    from {
      transform: rotate(-90deg) scale(0.6);
      opacity: 0;
    }
  }
`;

export default HeaderThemeButton;
