import React from 'react';
import styled from 'styled-components';
import { themedPalette } from '@/styles/themes';

export type EmptyStateProps = {
  title: string;
  children?: React.ReactNode;
};

function EmptyState({ title, children }: EmptyStateProps) {
  return (
    <Block role="status">
      <h2>{title}</h2>
      {children && <p>{children}</p>}
    </Block>
  );
}

const Block = styled.div`
  padding: 48px 0;
  text-align: center;
  h2 {
    margin: 0 0 8px;
    font-size: 26px;
  }
  p {
    margin: 0 auto;
    max-width: 46ch;
    color: ${themedPalette.mute};
    font-size: 15px;
  }
`;

export default React.memo(EmptyState);
