import { fonts, themedPalette } from '@/styles/themes';

/** The native select used for stage pickers on the research board: 44px tall, themed, with a drawn caret. */
export const selectStyle = `
  min-height: 44px;
  padding: 0 36px 0 14px;
  border: 1px solid ${themedPalette.line};
  border-radius: 12px;
  background-color: ${themedPalette.paper};
  background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%);
  background-position: calc(100% - 18px) 50%, calc(100% - 13px) 50%;
  background-size: 5px 5px;
  background-repeat: no-repeat;
  color: ${themedPalette.ink};
  font: 600 14px/1.2 ${fonts.sans};
  appearance: none;
  cursor: pointer;
  &:focus-visible {
    outline: 2px solid ${themedPalette.ink};
    outline-offset: 2px;
  }
`;
