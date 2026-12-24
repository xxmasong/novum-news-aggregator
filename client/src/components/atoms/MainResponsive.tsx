import React from 'react';
import styled from 'styled-components';
import media from '@/styles/media';

export type MainResponsiveProps = {
  className?: string;
  children: React.ReactNode;
};

function MainResponsive({ className, children }: MainResponsiveProps) {
  return <Block className={className}>{children}</Block>;
}

const Block = styled.div`
  width: 100%;
  max-width: 1296px;
  margin-left: auto;
  margin-right: auto;
  padding-left: 28px;
  padding-right: 28px;
  ${media.phone} {
    padding-left: 16px;
    padding-right: 16px;
  }
`;

export default MainResponsive;
