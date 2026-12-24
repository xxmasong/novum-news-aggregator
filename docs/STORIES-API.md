# Stories API

A story is one news event, grouped from articles that several outlets published about it.

## GET /api/news/stories

Query parameters: `category` (optional, a category slug), `q` (optional, search text) and `page` (optional, from 1).

Response:

```json
{
  "data": [Story],
  "page": 1,
  "hasMore": true,
  "updatedAt": "2026-12-24T01:00:00Z"
}
```

## GET /api/news/stories/{id}

Response: `{ "data": Story }`

## Types

```ts
type Story = {
  id: string;                 // stable for one cluster
  title: string;              // neutral headline for the event
  category: string;           // a category slug
  image: string | null;
  updatedAt: string;          // ISO time
  articles: Article[];        // newest first; length = source count
  brief: Brief | null;        // null until it has been generated
  agreement: Agreement | null;
  framing: Framing[];         // may be empty
  timeline: { at: string; text: string; cites: string[] }[]; // may be empty
};
type Article = {
  id: string;
  title: string;
  link: string;               // the original article URL
  outlet: string;             // the outlet's display name
  outletUrl: string | null;
  publishedAt: string;
  description: string | null;
  image: string | null;
};
type Cited = { text: string; cites: string[] };   // cites = Article ids
type Brief = { sentences: Cited[]; method: "model" | "extractive" };
type Agreement = {
  shared: Cited[];                                  // reported by all or most outlets
  partial: Cited[];                                 // reported by only some outlets
  disputed: { text: string; sides: Cited[] }[];     // outlets disagree
};
type Framing = { articleId: string; headline: string; tone: "neutral" | "alarming" | "positive" | "critical" };
```

Rules:
- Every sentence in a brief or an agreement must cite at least one article in the story.
- With no model available, `brief.method` is `"extractive"` (sentences taken from the article descriptions, with their citations), and `agreement` may be null.
