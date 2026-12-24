import * as React from 'react';
import styled from 'styled-components';
import ArticleCard, { ArticleCardSkeleton } from './FlatArticleCard';
import { StoryView } from '@/types/story';

const ArticleCardListBlock = styled.div`
  display: grid;
`;

interface ArticleCardListProps {
  stories: StoryView[];
  showAgreement?: boolean;
  loading?: boolean;
}

const ArticleCardList: React.FC<ArticleCardListProps> = ({ stories, showAgreement, loading }) => {
  return (
    <ArticleCardListBlock>
      {stories.map((story) => (
        <ArticleCard key={story.id} story={story} showAgreement={showAgreement} />
      ))}
      {loading && <ArticleCardListSkeleton forLoading={!!stories.length} />}
    </ArticleCardListBlock>
  );
};

export type ArticleCardListSkeletonProps = {
  forLoading?: boolean;
};

export function ArticleCardListSkeleton({
  forLoading,
}: ArticleCardListSkeletonProps) {
  return (
    <>
      {Array.from({ length: forLoading ? 1 : 4 }).map((_, i) => (
        <ArticleCardSkeleton key={i} />
      ))}
    </>
  );
}

export default ArticleCardList;
