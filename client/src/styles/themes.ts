type ThemeVariables = {
  bg: string;
  paper: string;
  ink: string;
  ink2: string;
  mute: string;
  line: string;
  soft: string;
  cite: string;
  cite_bg: string;
  agree: string;
  agree_bg: string;
  partial: string;
  partial_bg: string;
  clash: string;
  clash_bg: string;
  bg_page1: string;
  bg_page2: string;
  bg_element1: string;
  bg_element2: string;
  bg_element3: string;
  bg_element4: string;
  bg_element5: string;
  bg_element6: string;
  bg_element7: string;
  bg_element8: string;
  bg_invert: string;
  bg_inline_code: string;
  bg_tag: string;
  text1: string;
  text2: string;
  text3: string;
  text4: string;
  border1: string;
  border2: string;
  border3: string;
  border4: string;
  primary1: string;
  primary2: string;
  destructive1: string;
  destructive2: string;
  button_text: string;

  slight_layer: string;
  opaque_layer: string;
  editor_footer: string;

  prism_bg: string;
  prism_default_text: string;
  prism_selection_bg: string;
  prism_code_block_bg: string;
  prism_code_1: string;
  prism_code_2: string;
  prism_code_3: string;
  prism_code_4: string;
  prism_code_5: string;
  prism_code_6: string;
  prism_code_7: string;
  prism_code_8: string;
  prism_code_9: string;
  prism_line_number: string;
};

type Theme = 'light' | 'dark';
type VariableKey = keyof ThemeVariables;
type ThemedPalette = Record<VariableKey, string>;

const themeVariableSets: Record<Theme, ThemeVariables> = {
  light: {
    bg: '#F4F3EF',
    paper: '#FDFDFB',
    ink: '#121416',
    ink2: '#3D4249',
    mute: '#585E66',
    line: 'rgba(18,20,22,0.12)',
    soft: '#EFEEE9',
    cite: '#1D47C9',
    cite_bg: '#E6ECFC',
    agree: '#1D6B45',
    agree_bg: '#E3F3EA',
    partial: '#7A4B00',
    partial_bg: '#FBF0D9',
    clash: '#B8102B',
    clash_bg: '#FBE7EA',

    bg_page1: '#F4F3EF',
    bg_page2: '#FDFDFB',
    bg_element1: '#FDFDFB',
    bg_element2: '#EFEEE9',
    bg_element3: '#E6E5DF',
    bg_element4: '#DEDDD6',
    bg_element5: '#121416',
    bg_element6: '#3D4249',
    bg_element7: '#FDFDFB',
    bg_element8: '#FDFDFB',
    bg_invert: '#121416',
    bg_inline_code: '#EFEEE9',
    bg_tag: '#EFEEE9',

    text1: '#121416',
    text2: '#3D4249',
    text3: '#585E66',
    text4: '#8A9098',
    border1: '#121416',
    border2: 'rgba(18,20,22,0.28)',
    border3: 'rgba(18,20,22,0.12)',
    border4: 'rgba(18,20,22,0.12)',
    primary1: '#1D47C9',
    primary2: '#1D47C9',
    destructive1: '#B8102B',
    destructive2: '#9A0D24',
    button_text: '#FDFDFB',

    slight_layer: 'rgba(18,20,22,0.05)',
    opaque_layer: 'rgba(244,243,239,0.85)',
    editor_footer: '#FDFDFB',

    prism_bg: '#fbfcfd',
    prism_default_text: '#24292e',
    prism_selection_bg: 'rgba(0,0,0,0.15)',
    prism_code_block_bg: '#fbfcfd',
    prism_code_1: '#969896',
    prism_code_2: '#24292e',
    prism_code_3: '#a626a4',
    prism_code_4: '#63a35c',
    prism_code_5: '#0184bc',
    prism_code_6: '#50a14f',
    prism_code_7: '#a626a4',
    prism_code_8: '#005cc5',
    prism_code_9: '#a626a4',
    prism_line_number: '#585c63',
  },
  dark: {
    bg: '#0C0E11',
    paper: '#14171B',
    ink: '#ECEEF0',
    ink2: '#C3C8CE',
    mute: '#9AA1AA',
    line: 'rgba(236,238,240,0.12)',
    soft: '#1C2026',
    cite: '#9DB6FF',
    cite_bg: '#1D2740',
    agree: '#79D8A6',
    agree_bg: '#14301F',
    partial: '#F2C46B',
    partial_bg: '#33270F',
    clash: '#FF8595',
    clash_bg: '#3A1820',

    bg_page1: '#0C0E11',
    bg_page2: '#14171B',
    bg_element1: '#14171B',
    bg_element2: '#1C2026',
    bg_element3: '#232830',
    bg_element4: '#2A3039',
    bg_element5: '#ECEEF0',
    bg_element6: '#C3C8CE',
    bg_element7: '#1C2026',
    bg_element8: '#0C0E11',
    bg_invert: '#ECEEF0',
    bg_inline_code: '#1C2026',
    bg_tag: '#1C2026',
    text1: '#ECEEF0',
    text2: '#C3C8CE',
    text3: '#9AA1AA',
    text4: '#6B727B',
    border1: '#ECEEF0',
    border2: 'rgba(236,238,240,0.28)',
    border3: 'rgba(236,238,240,0.12)',
    border4: 'rgba(236,238,240,0.12)',
    primary1: '#9DB6FF',
    primary2: '#9DB6FF',
    destructive1: '#FF8595',
    destructive2: '#FFA3AF',
    button_text: '#14171B',

    slight_layer: 'rgba(236,238,240,0.08)',
    opaque_layer: 'rgba(12,14,17,0.85)',
    editor_footer: '#1C2026',

    prism_bg: '#1E1E1E',
    prism_default_text: '#e0e6f1',
    prism_selection_bg: '#383e49',
    prism_code_block_bg: '#1e1e1e',
    prism_code_1: '#7c858d',
    prism_code_2: '#abb2bf',
    prism_code_3: '#e06c75',
    prism_code_4: '#d19a66',
    prism_code_5: '#98c379',
    prism_code_6: '#56b6c2',
    prism_code_7: '#c678dd',
    prism_code_8: '#61afef',
    prism_code_9: '#c678dd',
    prism_line_number: '#5c6370',
  },
};

const buildCssVariables = (variables: ThemeVariables) => {
  const keys = Object.keys(variables) as (keyof ThemeVariables)[];
  return keys.reduce(
    (acc, key) =>
      acc.concat(`--${key.replace(/_/g, '-')}: ${variables[key]};`, '\n'),
    '',
  );
};

export const themes = {
  light: buildCssVariables(themeVariableSets.light),
  dark: buildCssVariables(themeVariableSets.dark),
};

const cssVar = (name: string) => `var(--${name.replace(/_/g, '-')})`;

const variableKeys = Object.keys(themeVariableSets.light) as VariableKey[];

export const themedPalette: Record<VariableKey, string> = variableKeys.reduce(
  (acc, current) => {
    acc[current] = cssVar(current);
    return acc;
  },
  {} as ThemedPalette,
);

export const fonts = {
  serif: `'Newsreader', Georgia, 'Times New Roman', serif`,
  sans: `'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif`,
};

export const ease = 'cubic-bezier(0.16, 1, 0.3, 1)';

/** Browser chrome colour per theme, kept in step with the manifest. */
export const themeColor = {
  light: '#FDFDFB',
  dark: '#14171B',
};
