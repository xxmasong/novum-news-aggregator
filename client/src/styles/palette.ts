import { themedPalette } from './themes';

const palette = {
  /* editorial */
  paper: '#FDFDFB',
  ink: '#121416',
  cite: '#1D47C9',
  agree: '#1D6B45',
  partial: '#7A4B00',
  clash: '#B8102B',
  /* teal */
  teal0: '#F3FFFB',
  teal1: '#C3FAE8',
  teal2: '#96F2D7',
  teal3: '#63E6BE',
  teal4: '#38D9A9',
  teal5: '#20C997',
  teal6: '#12B886',
  teal7: '#0CA678',
  teal8: '#099268',
  teal9: '#087F5B',
  /* gray */
  gray0: '#F8F9FA',
  gray1: '#F1F3F5',
  gray2: '#E9ECEF',
  gray3: '#DEE2E6',
  gray4: '#CED4DA',
  gray5: '#ADB5BD',
  gray6: '#868E96',
  gray7: '#495057',
  gray8: '#343A40',
  gray9: '#212529',
  /* red */
  red0: '#fff5f5',
  red1: '#ffe3e3',
  red2: '#ffc9c9',
  red3: '#ffa8a8',
  red4: '#ff8787',
  red5: '#ff6b6b',
  red6: '#fa5252',
  red7: '#f03e3e',
  red8: '#e03131',
  red9: '#c92a2a',
};

export const buttonColorMap: {
  [color: string]: {
    background: string;
    color: string;
    hoverBackground: string;
  };
} = {
  teal: {
    background: themedPalette.ink,
    color: themedPalette.paper,
    hoverBackground: themedPalette.ink2,
  },
  lightGray: {
    background: themedPalette.bg_element4,
    color: themedPalette.text1,
    hoverBackground: themedPalette.bg_element3,
  },
  gray: {
    background: palette.gray6,
    color: 'white',
    hoverBackground: palette.gray5,
  },
  darkGray: {
    background: themedPalette.bg_element5,
    color: themedPalette.button_text,
    hoverBackground: themedPalette.bg_element6,
  },
  transparent: {
    background: 'none',
    color: themedPalette.primary1,
    hoverBackground: themedPalette.slight_layer,
  },
  red: {
    background: themedPalette.destructive1,
    color: themedPalette.button_text,
    hoverBackground: themedPalette.destructive2,
  },
};

/**
 * Outlet chip colours. Each one carries white initials at AA contrast; an
 * outlet always gets the same colour from its name.
 */
export const outletColors = [
  '#1D47C9', '#0F766E', '#9A3412', '#6D28D9',
  '#BE123C', '#334155', '#166534', '#854D0E',
];

export const outletColor = (name: string) => {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return outletColors[Math.abs(hash) % outletColors.length];
};

export const outletInitials = (name: string) =>
  name
    .replace(/^the\s+/i, '')
    .split(/[\s.-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || '?';

export default palette;
