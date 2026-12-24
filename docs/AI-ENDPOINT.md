# Brief endpoint

The Laravel server (`php artisan novum:ingest`) sends each story with two or more outlets to one HTTP endpoint and stores the brief it returns. This page is the contract for that endpoint, so it can be built as a Cloudflare Worker or any other service.

When `NOVUM_AI_URL` or `NOVUM_AI_SECRET` is not set, or a call fails, or the reply does not validate, the server writes an extractive brief instead (sentences copied from the article descriptions, `method: "extractive"`). The site works without the endpoint.

## Request

```
POST {NOVUM_AI_URL}
Authorization: Bearer {NOVUM_AI_SECRET}
Content-Type: application/json
Accept: application/json
```

```json
{
  "version": 1,
  "story": { "id": "st3f9a0c1d2e4b5a6c", "title": "Strong earthquake strikes central Chile", "category": "world" },
  "articles": [
    {
      "id": "231",
      "outlet": "BBC News",
      "title": "Strong earthquake strikes central Chile, damaging buildings in Santiago",
      "description": "A magnitude 7.1 earthquake struck central Chile on Tuesday...",
      "publishedAt": "2026-12-22T08:10:00Z",
      "link": "https://www.bbc.com/news/articles/..."
    }
  ]
}
```

- `articles` holds the newest article of each outlet, oldest first, at most 12 (`NOVUM_BRIEF_MAX_ARTICLES`).
- `description` is plain text, at most about 1,000 characters, and may be `null`.
- The endpoint must reject requests whose bearer token does not match its secret (401) and should answer within 45 seconds (`NOVUM_AI_TIMEOUT`).

## Response

Status 200 with a JSON object (no Markdown fences, no wrapper):

```json
{
  "title": "Magnitude 7.1 earthquake hits central Chile",
  "brief": {
    "sentences": [
      { "text": "A magnitude 7.1 earthquake struck central Chile on Tuesday, damaging buildings in Santiago.", "cites": ["231", "240"] }
    ]
  },
  "agreement": {
    "shared": [{ "text": "Buildings were damaged in the capital, Santiago.", "cites": ["231", "240", "255"] }],
    "partial": [{ "text": "Power was cut to thousands of homes.", "cites": ["231"] }],
    "disputed": [
      {
        "text": "How many people were injured",
        "sides": [
          { "text": "At least 12 people were injured.", "cites": ["231"] },
          { "text": "Dozens of people were injured.", "cites": ["255"] }
        ]
      }
    ]
  },
  "framing": [
    { "articleId": "231", "headline": "Strong earthquake strikes central Chile, damaging buildings in Santiago", "tone": "neutral" }
  ],
  "timeline": [
    { "at": "2026-12-22T08:10:00Z", "text": "The earthquake struck central Chile.", "cites": ["231"] }
  ]
}
```

Any other status, a body that is not JSON, or a brief with no valid sentence counts as a failure.

## How the server validates the reply

- A sentence (`brief.sentences`, `agreement.shared`, `agreement.partial`, each disputed side, each timeline entry) is kept only if `text` is a non-empty string of at most 600 characters and `cites` is a non-empty array whose every id is one of the request's article ids. Otherwise the sentence is dropped.
- At most 8 brief sentences and 12 items in every other list are kept.
- A disputed point is kept only with a `text` and at least 2 valid sides.
- `framing` entries need an `articleId` from the request, a `headline` and a `tone` of `neutral`, `alarming`, `positive` or `critical`. One entry per article.
- `timeline[].at` must be an ISO 8601 time (`YYYY-MM-DD...`). Entries are sorted by time.
- `agreement.shared` items need 2 or more cites and `agreement.partial` items exactly 1; items in the wrong list are moved.
- `title`, when present (at most 200 characters), replaces the story's headline.
- `brief.method` is always set to `"model"` by the server.
- If no brief sentence survives, the whole reply is discarded and the extractive brief is used.

Briefs are cached per story with a fingerprint of the articles sent, so the endpoint is called again only when the story's articles change. At most `NOVUM_BRIEF_MAX_PER_RUN` (default 15) calls are made per ingestion run.

## JSON schema

Use this as the structured-output schema for the model call (JSON Schema draft 2020-12).

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "NovumStoryBrief",
  "type": "object",
  "additionalProperties": false,
  "required": ["title", "brief", "agreement", "framing", "timeline"],
  "$defs": {
    "cited": {
      "type": "object",
      "additionalProperties": false,
      "required": ["text", "cites"],
      "properties": {
        "text": { "type": "string", "minLength": 1, "maxLength": 600 },
        "cites": { "type": "array", "minItems": 1, "items": { "type": "string" } }
      }
    }
  },
  "properties": {
    "title": { "type": "string", "minLength": 1, "maxLength": 200 },
    "brief": {
      "type": "object",
      "additionalProperties": false,
      "required": ["sentences"],
      "properties": {
        "sentences": { "type": "array", "minItems": 1, "maxItems": 5, "items": { "$ref": "#/$defs/cited" } }
      }
    },
    "agreement": {
      "type": "object",
      "additionalProperties": false,
      "required": ["shared", "partial", "disputed"],
      "properties": {
        "shared": { "type": "array", "maxItems": 6, "items": { "$ref": "#/$defs/cited" } },
        "partial": { "type": "array", "maxItems": 6, "items": { "$ref": "#/$defs/cited" } },
        "disputed": {
          "type": "array",
          "maxItems": 4,
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": ["text", "sides"],
            "properties": {
              "text": { "type": "string", "minLength": 1, "maxLength": 300 },
              "sides": { "type": "array", "minItems": 2, "maxItems": 4, "items": { "$ref": "#/$defs/cited" } }
            }
          }
        }
      }
    },
    "framing": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["articleId", "headline", "tone"],
        "properties": {
          "articleId": { "type": "string" },
          "headline": { "type": "string", "minLength": 1, "maxLength": 300 },
          "tone": { "type": "string", "enum": ["neutral", "alarming", "positive", "critical"] }
        }
      }
    },
    "timeline": {
      "type": "array",
      "maxItems": 8,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["at", "text", "cites"],
        "properties": {
          "at": { "type": "string", "format": "date-time" },
          "text": { "type": "string", "minLength": 1, "maxLength": 300 },
          "cites": { "type": "array", "minItems": 1, "items": { "type": "string" } }
        }
      }
    }
  }
}
```

## Prompt

Send the system prompt as is. Build the user message from the request: one block per article, in the order received.

### System prompt

```
You write neutral news briefs for Novum, a news reader that groups articles from several outlets into one story.

You are given the articles of ONE story. Each article has an id, an outlet, a title, a publication time and a short description. These articles are your only source.

Rules:
1. Use only facts stated in the articles you are given. Do not add background, context, numbers, names, dates, causes or consequences from your own knowledge, even if you believe them to be true. If the articles do not say it, leave it out.
2. Every sentence you write must cite, in "cites", the id of every article that states its content, and only those. Never cite an id that was not given. A sentence you cannot cite must not be written.
3. When outlets give different figures or accounts, do not pick one. Report the difference under agreement.disputed, with each side citing the articles that hold it.
4. Write in plain, neutral English. Attribute claims ("officials said", "according to") the way the articles do. No opinions, predictions, speculation or loaded words.
5. Keep each sentence short: one fact or claim, under 40 words.

Output one JSON object that matches the schema, and nothing else:
- title: a neutral headline for the event, under 15 words, using only facts from the articles.
- brief.sentences: 3 to 5 sentences that tell a reader what happened, most important first.
- agreement.shared: facts reported by all or most outlets. agreement.partial: facts only some outlets report. agreement.disputed: points where outlets disagree. Lists may be empty.
- framing: one entry per article: its id, its original headline copied exactly, and its tone: "neutral" (states facts), "alarming" (stresses danger, fear or urgency), "positive" (stresses good news or success) or "critical" (stresses blame or failure). Judge the headline only.
- timeline: dated events stated in the articles, oldest first, with "at" in ISO 8601 UTC. Use an article's publication time only when the article says the event happened at that time. Leave the list empty if the articles give no clear times.
```

### User message

```
Story category: {story.category}
Current headline: {story.title}

Articles:

[id: {article.id}]
Outlet: {article.outlet}
Published: {article.publishedAt}
Title: {article.title}
Description: {article.description or "(none)"}

[id: ...]
...

Write the brief for this story as JSON.
```

### Worker notes

- Compare the bearer token with the secret in constant time and return 401 on mismatch.
- Ask the model for structured output with the schema above and a low temperature (0 to 0.3).
- Before replying, drop any sentence that cites an id not in the request. The server does this too, but cleaning it at the source keeps the logs clear.
- Return 502 if the model call fails, so the server falls back to the extractive brief.

## Eval mode and the judge (Novum's Worker)

These are extensions of the Cloudflare Worker in `workers/brief/`, used by `php artisan novum:eval` ([EVALS.md](EVALS.md)). The production server does not send them.

- Request fields `"eval": true` and `"prompt": 1 | 2` (default 2). Eval requests count against a separate daily counter (150), never the live cap of 60. Prompt 1 is the original prompt, kept so before/after runs can be repeated; it also skips the shared/partial re-bucketing.
- Every reply has `meta`: `{ model, ms, prompt, attempts, usage: { promptTokens, completionTokens, neurons }, agreement: { citesSeen, citesValid, moved, modelShared, promoted } }`. `neurons` is estimated from token counts and the Workers AI price list. `citesSeen/citesValid` count cite values the model wrote before cleaning.
- Cleaning (prompt 2): items with 2+ cites go to `shared`, 1 cite to `partial`; if `shared` is still empty, brief sentences that cite 2+ articles are copied into it (`promoted`).
- `POST /judge` with `{ "items": [{ "id", "text", "sources": [{ "outlet", "title", "description" }] }] }` (at most 16) labels each claim `supported`, `partial` or `unsupported` against only its sources, with `@cf/meta/llama-3.1-8b-instruct-fast` at temperature 0. Reply: `{ "results": [{ "id", "label", "missing" }], "meta": { "model", "ms", "usage" } }`. Same bearer secret; counts against the eval counter.

