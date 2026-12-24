# Plan: Ask the news

- **Retrieval (Laravel):** `AskRetriever` ranks the last 72 h of `news_articles` with SQLite FTS5 bm25 (title weight 3; external-content index plus triggers in migration `2026_12_24_300001`), with a TF-IDF fallback in PHP. Coverage filter on idf weight of the question words (article 60%, or 30% inside a story that covers 60%), boosts for story-title match, outlet count and recency. Selection: ≤10 articles, ≤2 per story from different outlets, ≤3 per outlet.
- **Answer (Cloudflare Worker `novum-ask`):** Workers AI llama-3.3-70b fp8-fast with an inlined json_schema `{answer:{sentences:[{text,cites}]},followups}`; cleaning copied from the brief Worker (loose cites, cites in text, salvage of cut JSON); drops meta sentences about "the articles"; one retry; KV daily cap 100; bearer secret.
- **Endpoint:** `POST /api/news/ask` (`AskRouteProps`, `AskController`, `AskRequest`, `throttle:5,1`). `AskValidator` matches cites strictly against the sent ids. Cache by normalized question for 15 min (answers and refusals only).
- **Client:** `/ask` page (`AskPanel` organism; `AskForm`, `AskChips`, `AskAnswer`, `AskSources` molecules; `useAsk` hook; `AskService`), question in the URL (`?q=`), header `HeaderAskButton`.
- Contract: `docs/ASK-API.md`.
