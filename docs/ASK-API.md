# Ask the news

A reader asks a question; Novum answers in a few sentences drawn only from its own articles of the last 72 hours, and every sentence cites the articles it comes from.

## Reader endpoint

```
POST /api/news/ask
Content-Type: application/json

{ "q": "What happened with the Iran talks today?" }
```

- `q`: required string, 3 to 300 characters (422 otherwise).
- Rate limit: 5 requests a minute per IP (429 after that).
- Answers are cached for 15 minutes by the normalized question (lower case, letters and digits, single spaces).

Response, always 200 when the question is valid:

```json
{
  "answer": { "sentences": [{ "text": "Iran and the US resumed talks in Oman.", "cites": ["231", "240"] }] },
  "sources": [
    { "id": "231", "storyId": "st3f9a…", "outlet": "BBC News", "outletUrl": "https://www.bbc.com/news",
      "title": "…", "description": "…", "link": "https://…", "image": null, "publishedAt": "2026-12-22T08:10:00Z" }
  ],
  "followups": ["Who led the delegations?"],
  "note": null,
  "meta": { "ms": 1840, "model": "@cf/meta/llama-3.3-70b-instruct-fp8-fast", "cached": false }
}
```

- Every id in `cites` is the id of an entry in `sources`; the server drops any other cite, and any sentence left without one.
- `sources` are ranked best first, at most 10, at most two per story, spread across outlets. The client numbers them from 1 in this order.
- `note` is `null` with an answer. Otherwise `sentences` is empty and `note` is one of:
  - `"Novum's recent articles don't cover that."`: nothing relevant was found, or the model found no answer in the sources.
  - `"Answers are unavailable right now; here are the most relevant articles."`: the Worker is not configured, failed, or returned nothing valid. Not cached.

## Retrieval

`App\Services\News\AskRetriever`. With SQLite and FTS5 (migration `2026_12_24_300001`, an external-content index `news_articles_fts` kept in step by triggers) articles are ranked with bm25, title weighted 3:1. Without FTS5 the same ranking runs as TF-IDF in PHP. An article must hold at least 60% of the question's word weight (idf), or 30% when its story's matching articles together hold 60%. Scores are scaled by that coverage, by how well the story title matches, by the story's outlet count and by age.

## Worker endpoint (novum-ask)

Source: `workers/ask/worker.js`. Workers AI `@cf/meta/llama-3.3-70b-instruct-fp8-fast` with an inlined JSON schema, a KV daily cap of 100 calls (`novum-ask-usage`), bearer auth with `NOVUM_ASK_SECRET`.

```
POST {NOVUM_ASK_URL}
Authorization: Bearer {NOVUM_ASK_SECRET}

{ "version": 1, "question": "…", "now": "2026-12-22T12:00:00Z",
  "articles": [{ "id": "231", "outlet": "BBC News", "title": "…", "description": "…", "publishedAt": "…" }] }
```

Reply: `{ "answer": { "sentences": [{ "text", "cites": [id] }] }, "followups": [string], "meta": { "model", "ms" } }`. An empty `sentences` list means the articles do not answer the question. Errors: 401 bad token, 400 bad request, 503 daily cap, 502 model failed.

Server env: `NOVUM_ASK_URL`, `NOVUM_ASK_SECRET` (optional: `NOVUM_ASK_TIMEOUT`=30, `NOVUM_ASK_WINDOW_HOURS`=72, `NOVUM_ASK_MAX_ARTICLES`=10, `NOVUM_ASK_CACHE_MINUTES`=15).
