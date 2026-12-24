import { useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { ThemeProvider as MuiThemeProvider, createTheme } from '@mui/material/styles';
import themes from '@/config/themes';
import { Themes } from '@/enums/constants';
import { RootState } from '@/store';
import { setSystemTheme } from '@/store/theme';
import { useTheme } from '@/hooks/useTheme';
import { themeColor } from '@/styles/themes';

const ThemeProvider = ({ children }: {children: JSX.Element}) => {
  const dispatch = useDispatch();
  const theme = useSelector((state: RootState) => state.theme.theme);
  const active = useTheme();

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => dispatch(setSystemTheme(query.matches ? Themes.DARK : Themes.LIGHT));
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, [dispatch]);
  
  useEffect(() => {
    if (theme !== Themes.DEFAULT) {
      document.body.dataset.theme = theme;
    }
  }, [theme]);

  // The browser bar follows the chosen theme, not only the system one.
  useEffect(() => {
    if (theme === Themes.DEFAULT) return;
    document
      .querySelectorAll('meta[name="theme-color"]')
      .forEach((meta) => meta.setAttribute('content', themeColor[active]));
  }, [theme, active]);

  const muiTheme = useMemo(() => createTheme(themes[active as Themes]), [active]);

  return <MuiThemeProvider theme={muiTheme}>{children}</MuiThemeProvider>;
};

export default ThemeProvider;
