import React, { useMemo } from 'react';
import styled from 'styled-components';
import ArticleCard, { ArticleCardSkeleton } from './ArticleCard';
import { mediaQuery } from '@/styles/media';
import { NewsDataArticle } from '@/types/news';
import { groupStories } from '@/lib/stories';

export type ArticleCardGridProps = {
  articles: NewsDataArticle[];
  loading?: boolean;
  forHome?: boolean;
  forArticle?: boolean;
};

function ArticleCardGrid({ articles, loading, forHome, forArticle }: ArticleCardGridProps) {
  // The home feed is where wire stories repeat, so only it is grouped; search
  // and category results show every match.
  const stories = useMemo(
    () => (forHome ? groupStories(articles) : articles.filter(Boolean).map((lead) => ({ lead, others: [] }))),
    [articles, forHome],
  );
  return (
    <Block>
     {stories.map(({ lead, others }, i) => (
        <ArticleCard
          key={i}
          article={lead}
          forHome={forHome}
          forArticle={forArticle}
          alsoCoveredBy={others.map((o) => o.source_id)}
        />
      ))}
      {loading &&
        Array.from({ length: 10 }).map((_, i) => (
          <ArticleCardSkeleton 
            key={i} 
            forHome={forHome} 
            forArticle={forArticle}
          />
        )
      )}
    </Block>
  );
}

const Block = styled.div`
  display: flex;
  margin: -1rem;
  flex-wrap: wrap;
  ${mediaQuery(767)} {
    margin: 0;
  }
  justify-content: center;
`;

export default React.memo(ArticleCardGrid);
