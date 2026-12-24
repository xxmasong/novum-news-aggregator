import { ThemeOptions } from '@mui/material/styles';
import { deepmerge } from '@mui/utils';
import { Themes } from '@/enums/constants';
import { fonts } from '@/styles/themes';

const sharedTheme = {
  palette: {
    background: {
      default: '#F4F3EF',
      paper: '#FDFDFB',
    },
  },
  shape: {
    borderRadius: 12,
  },
  typography: {
    fontFamily: fonts.sans,
    button: {
      textTransform: 'none',
      fontWeight: 600,
    },
  },
  components: {
    MuiButtonBase: {
      defaultProps: {
        disableRipple: true,
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          minHeight: 44,
        },
      },
    },
    MuiDivider: {
      styleOverrides: {
        vertical: {
          marginRight: 10,
          marginLeft: 10,
        },
        middle: {
          marginTop: 10,
          marginBottom: 10,
          width: '80%',
        },
      },
    },
  },
} as ThemeOptions;

const themes: Record<Themes, ThemeOptions> = {
  light: deepmerge(sharedTheme, {
    palette: {
      mode: 'light',
      background: {
        default: '#F4F3EF',
        paper: '#FDFDFB',
      },
      primary: {
        main: '#1D47C9',
      },
      error: {
        main: '#B8102B',
      },
      success: {
        main: '#1D6B45',
      },
      warning: {
        main: '#7A4B00',
      },
      text: {
        primary: '#121416',
        secondary: '#3D4249',
      },
    },
  }),

  dark: deepmerge(sharedTheme, {
    palette: {
      mode: 'dark',
      background: {
        default: '#0C0E11',
        paper: '#14171B',
      },
      primary: {
        main: '#9DB6FF',
      },
      error: {
        main: '#FF8595',
      },
      success: {
        main: '#79D8A6',
      },
      warning: {
        main: '#F2C46B',
      },
      text: {
        primary: '#ECEEF0',
        secondary: '#C3C8CE',
      },
    },
  }),

  default: sharedTheme,
};

export default themes;
