import React from 'react';
import styled from 'styled-components';
import { themedPalette } from '@/styles/themes';

export type SettingEditButtonProps = {
  onClick?: () => void;
  customText: string;
};

function SettingEditButton({ onClick, customText }: SettingEditButtonProps) {
  return <StyledButton onClick={onClick}>{customText}</StyledButton>;
}

SettingEditButton.defaultProps = {
  customText: 'Edit',
};

const StyledButton = styled.button`
  min-height: 44px;
  padding: 0 4px;
  border: none;
  display: inline-flex;
  align-items: center;
  font: inherit;
  font-size: 15px;
  font-weight: 600;
  color: ${themedPalette.cite};
  background: none;
  cursor: pointer;
  &:hover {
    color: ${themedPalette.ink};
  }
`;

export default SettingEditButton;
