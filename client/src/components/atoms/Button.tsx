import * as React from 'react';
import styled, { css } from 'styled-components';
import { buttonColorMap } from '@/styles/palette';
import media from '@/styles/media';
import { themedPalette } from '@/styles/themes';

type ColorType =
  | 'teal'
  | 'gray'
  | 'darkGray'
  | 'lightGray'
  | 'transparent'
  | 'red';
type ButtonSize = 'medium' | 'large';

const ButtonBlock = styled.button<{
  color: ColorType;
  inline: boolean;
  size: ButtonSize;
  responsive?: boolean;
}>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
  cursor: pointer;
  outline: none;
  border: none;
  color: white;
  background: ${(props) => buttonColorMap[props.color].background};
  color: ${(props) => buttonColorMap[props.color].color};
  &:hover,
  &:focus {
    background: ${(props) => buttonColorMap[props.color].hoverBackground};
  }
  border-radius: 12px;
  font-family: inherit;
  font-weight: 600;
  padding-top: 0;
  padding-bottom: 0;
  ${(props) =>
    props.inline &&
    css`
      & + & {
        margin-left: 0.5rem;
      }
    `}

  ${(props) =>
    props.responsive &&
    css`
      ${media.small} {
        height: 2.5rem;
        padding-left: 0.9375rem;
        padding-right: 0.9375rem;
        font-size: 0.875rem;
      }
    `}

  ${(props) =>
    props.size === 'medium' &&
    css`
      min-height: 44px;
      padding-left: 1.125rem;
      padding-right: 1.125rem;
      font-size: 15px;
    `}

    ${(props) =>
    props.size === 'large' &&
    css`
      min-height: 48px;
      padding-left: 1.125rem;
      padding-right: 1.125rem;
      & + & {
        margin-left: 0.875rem;
      }
      font-size: 1.125rem;
    `}

    &:disabled {
    cursor: not-allowed;
    background: ${themedPalette.bg_element4};
    color: ${themedPalette.text3};
    &:hover {
      background: ${themedPalette.bg_element4};
      color: ${themedPalette.text3};
    }
  }
`;

interface ButtonProps extends Omit<React.HTMLProps<HTMLButtonElement>, 'size'> {
  color?: ColorType;
  inline?: boolean;
  size?: ButtonSize;
  responsive?: boolean;
}

const Button: React.FC<ButtonProps> = ({
  children,
  ref,
  color = 'teal',
  inline,
  size = 'medium',
  responsive = false,
  ...rest
}) => {
  const htmlProps = rest as any;
  return (
    <ButtonBlock
      color={color}
      inline={inline}
      size={size}
      responsive={responsive}
      {...htmlProps}
      onClick={(e) => {
        if (htmlProps.onClick) {
          htmlProps.onClick(e);
        }
        (e.target as HTMLButtonElement).blur();
      }}
    >
      {children}
    </ButtonBlock>
  );
};

export default Button;
