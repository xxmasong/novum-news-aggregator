import React from 'react';
import styled from 'styled-components';
import { themedPalette } from '@/styles/themes';

export interface SearchResultInfoProps {
  count: number;
  keyword?: string;
  noun?: 'story' | 'article';
}

function SearchResultInfo({ count, keyword, noun = 'story' }: SearchResultInfoProps) {
  const many = noun === 'story' ? 'stories' : 'articles';
  if (count === 0) {
    return (
      <Info role="status">
        No {many} found{keyword ? <> for <b>{keyword}</b></> : null}. Try fewer or different words.
      </Info>
    );
  }
  return (
    <Info role="status">
      <b>{count}</b> {count === 1 ? noun : many} found{keyword ? <> for <b>{keyword}</b></> : null}.
    </Info>
  );
}

const Info = styled.p`
  margin: 0 0 4px;
  padding-bottom: 12px;
  border-bottom: 2px solid ${themedPalette.ink};
  font-size: 15px;
  line-height: 1.5;
  color: ${themedPalette.mute};
  b {
    color: ${themedPalette.ink};
  }
`;

export default SearchResultInfo;
