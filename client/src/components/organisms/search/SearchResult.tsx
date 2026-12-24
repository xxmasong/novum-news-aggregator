import { useCallback, useEffect, useMemo, useState } from 'react';
import SearchResultInfo from '@/components/molecules/search/SearchResultInfo';
import ArticleCardList from '@/components/atoms/FlatArticleCardList';
import useScrollPagination from '@/hooks/useScrollPagination';
import useStoryFeed from '@/hooks/useStoryFeed';
import { searchArticles } from '@/services/NewsService';
import useAuth from '@/hooks/useAuth';
import { storiesFromArticles } from '@/lib/stories';
import { NewsDataArticle } from '@/types/news';

export interface SearchResultProps {
  keyword: string;
}

/** Article search, for when the stories endpoint is unavailable. */
function FallbackSearchResult({ keyword }: SearchResultProps) {
  const {user} = useAuth();
  const [loading, setLoading] = useState(false);
  const [articles, setArticles] = useState<NewsDataArticle[]>([]);
  const [page, setPage] = useState("");

  const onLoadMoreByOffset = useCallback(async () => {
    setLoading(true);
    let country:string[] = [];
    if (user && user?.country) {
      country = [user?.country?.code];
    }
    const search = keyword?.replace(/^"(.*)"$/, '$1') || "";
    if (search.length > 0) {
      const data = await searchArticles(search, country, page, /^".*"$/.test(keyword));
      if (data?.status === 'success') {
        setArticles((prev) => [...prev, ...data.results]);
        setPage(data?.nextPage);
      }  
    }    
    setLoading(false);
  }, [user, keyword, page]);

  useEffect(() => {
    setArticles([]);
    setPage("");
    onLoadMoreByOffset();
  }, [keyword]);

  useScrollPagination({
    offset: articles?.length,
    stop: !page,
    onLoadMoreByOffset,
  });

  const stories = useMemo(() => storiesFromArticles(articles, false), [articles]);

  return (
    <>
      {!loading && <SearchResultInfo count={stories.length} keyword={keyword} noun="article" />}
      <ArticleCardList stories={stories} loading={loading} />
    </>
  );
}

function SearchResult({ keyword }: SearchResultProps) {
  const q = keyword?.trim() || '';
  const feed = useStoryFeed({ q, skip: !q });

  if (!q) return null;
  if (feed.mode === 'fallback') return <FallbackSearchResult keyword={q} />;

  const loading = feed.mode === 'pending' || feed.loading;
  return (
    <>
      {!loading && <SearchResultInfo count={feed.stories.length} keyword={q} noun="story" />}
      <ArticleCardList stories={feed.stories} loading={loading} showAgreement />
    </>
  );
}

export default SearchResult;
