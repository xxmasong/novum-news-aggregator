import { useMemo } from 'react';
import SearchTemplate from '@/components/templates/SearchTemplate';
import LargeSearchInput from '@/components/organisms/search/LargeSearchInput';
import SearchResult from '@/components/organisms/search/SearchResult';
import { RouteComponentProps } from 'react-router';
import qs from 'qs';
import styled from 'styled-components';
import FollowButton from '@/components/atoms/FollowButton';

function SearchPage({ location }: RouteComponentProps) {
  const query = useMemo(() => {
    const parsed = qs.parse(location.search, {
      ignoreQueryPrefix: true,
    }) as { q: string };

    return parsed;
  }, [location.search]);

  const topic = typeof query.q === 'string' ? query.q.replace(/["“”]/g, '').trim().slice(0, 64) : '';

  return (
    <SearchTemplate>
      <h1>Search</h1>
      <p className="lede">Find a story by topic, place or outlet. Put words in quotes to search headlines only.</p>
      <LargeSearchInput initialKeyword={query.q} />
      {topic && (
        <FollowRow>
          <FollowButton kind="keyword" value={topic} />
        </FollowRow>
      )}
      <SearchResult keyword={query.q} />
    </SearchTemplate>
  );
}

const FollowRow = styled.div`
  margin: 12px 0 4px;
`;

export default SearchPage;
