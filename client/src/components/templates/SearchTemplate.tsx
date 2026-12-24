import React from 'react';
import styled from 'styled-components';
import media from '@/styles/media';
import { themedPalette } from '@/styles/themes';

const SearchTemplateBlock = styled.main`
  width: 100%;
  max-width: 824px;
  margin-left: auto;
  margin-right: auto;
  padding: 32px 28px 48px;
  h1 {
    margin: 0 0 6px;
    font-size: 48px;
    letter-spacing: -0.03em;
  }
  .lede {
    margin: 0 0 20px;
    color: ${themedPalette.mute};
    font-size: 15px;
  }
  ${media.phone} {
    padding: 16px 16px 40px;
    h1 {
      font-size: 34px;
    }
  }
`;

export interface SearchTemplateProps {
  children: React.ReactNode;
}

function SearchTemplate({ children }: SearchTemplateProps) {
  return (
    <SearchTemplateBlock>
      {children}
    </SearchTemplateBlock>
  );
}

export default SearchTemplate;
