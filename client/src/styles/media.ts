export const mediaQuery = (maxWidth: number) => `
  @media (max-width: ${maxWidth}px)
`;

const media = {
  xxlarge: mediaQuery(1920),
  xlarge: mediaQuery(1440),
  large: mediaQuery(1200),
  medium: mediaQuery(1024),
  small: mediaQuery(768),
  xsmall: mediaQuery(375),
  custom: mediaQuery,
  /** Layout steps from the design: tablet below 900px, phone below 520px. */
  tablet: mediaQuery(900),
  phone: mediaQuery(520),
  coarse: '@media (pointer: coarse)',
  hover: '@media (hover: hover) and (pointer: fine)',
};

export default media;
