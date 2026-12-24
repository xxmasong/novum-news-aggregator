# Novum

Novum is a news reader that groups the same story from 20 outlets, shows with citations what they agree and disagree on, and turns the news into checkable forecasts that are scored in public.

**Live demo:** https://novum.xenitsystems.com (one click, no sign-up) | **How the AI is checked:** https://novum.xenitsystems.com/quality

![Novum story page](docs/screenshot.png)

## The problem

One event can produce many articles with different headlines, details, and emphasis. A reader has to open each article and compare the accounts by hand. That makes it hard to see what several outlets confirm, where they differ, and how the story changes over time. It also leaves forecasts in the news hard to find and harder to check later.

## What it does

- Groups the same story from 20 RSS feeds.
- Writes a cited brief for each story.
- Separates points that outlets agree on from points they dispute.
- Shows how each outlet frames the story.
- Builds a cited timeline.
- Lets readers ask the news. Answers use only recent articles, cite every sentence, and say “not covered” when the articles cannot answer.
- Lets readers follow topics.
- Saves stories for offline reading.
- Explains why each story appears in a personal feed.
- Publishes a status page for feeds and ingestion.
- Publishes a quality page with eval results and limits.
- Installs as a Progressive Web App.
- Supports dark and light themes.
- **Forecasts**
  - A daily job writes 0–2 yes/no forecasts for each top story. Each has a question, a deadline 1–30 days out, a rule for what counts as yes, a probability, an area, sources, and one practical step.
  - Server checks reject buy or sell wording, citations that are not real story articles, and deadlines outside the allowed window.
  - Published forecasts are never edited. Each day’s new rows get a SHA-256 fingerprint.
  - After the deadline, a daily job checks cited later news. It settles the forecast or marks it “couldn’t be checked.”
  - The public track record shows Brier score, skill against a coin flip, and “of our last N likely calls, H happened.”
  - Probabilities appear as “7 in 10” plus a likelihood word. They are estimates, never advice.
- **Research board** (`/board`)
  - A team board moves companies and subjects through Watching, Researching, Affected and Prediction.
  - Each item has notes, facts that must cite a Novum article, related open forecasts, the “Is it affected?” result and an append-only history that survives deletes.
  - Owners and members can change the board; viewers and visitors can only read it.

## How it works

```mermaid
flowchart TD
    RSS[RSS feeds] -->|every 15 min| Ingest[Laravel ingest]
    Ingest --> DB[(SQLite)]
    DB --> Cluster[TF-IDF clustering]
    Cluster --> Stories[Stories]
    Stories --> Brief[Brief Worker<br/>Workers AI + json_schema]
    Brief --> BriefCheck[BriefValidator<br/>citation check]
    BriefCheck --> API[Laravel API]
    API --> Client[React client]

    Question[Question] --> Search[FTS5 search]
    Search --> Ask[Ask Worker]
    Ask --> AskCheck[Citation check]
    AskCheck --> Answer[Answer]

    Top[Top stories] --> ForecastRoute[Forecast route]
    ForecastRoute --> ForecastCheck[ForecastValidator]
    ForecastCheck --> Forecasts[(Forecasts table<br/>append-only)]
    Forecasts --> Fingerprint[Ledger fingerprint]

    Passed[Deadline passed] --> Evidence[FTS5 evidence]
    Evidence --> Resolve[Resolve route]
    Resolve --> Score[Status + Brier]
    Score --> Record[/record]
```

- Laravel reads public RSS and Atom feeds every 15 minutes, stores articles in SQLite, and removes articles outside the retention window.
- TF-IDF groups related articles without a remote embedding service.
- Workers AI runs Llama 3.3 70B with `json_schema`; an extractive brief keeps stories readable when the route is unavailable or capped.
- The Worker cleans citations, then Laravel checks them again before storing or returning text.
- Ask and forecast settlement retrieve recent evidence with SQLite FTS5. The forecast ledger exposes outcomes and scoring through `/record`.

## Measured quality

| Metric | Before (prompt 1, production) | After (prompt 2 + checks) |
|---|---|---|
| Model briefs with at least one shared fact | **0 of 17 (0%)** | **25 of 25 (100%)**, 2.76 per brief |
| Shared facts citing 2 or more outlets | n/a (none) | 69 of 69 (100%) |
| Disputes caught (4 stories with different numbers) | 1 of 4 (1 of 2 that had a model brief) | **4 of 4** |
| Brief sentences supported (judge) | 69 of 78 (88.5%) | 92 of 104 (88.5%) |
| Citation validity, stored brief | 200 of 200 (100%) | 588 of 588 (100%) |
| Latency p50 / p95 (server wall time) | not recorded | 10.9 s / 22.8 s (range 7.1–23.7 s) |
| Model share (70B / 8B fallback / extractive) | 17 / 0 / 8 of 25 | 25 / 0 / 0 of 25 |

The method uses a fixed golden set of real RSS headlines and summaries, a source-bound model judge, a lexical check, planted controls, and manual review of unsupported labels. See [docs/EVALS.md](docs/EVALS.md).

## Key decisions and trade-offs

- Chose the Workers AI free tier with a daily cap and an extractive fallback over a paid API because the reader must still work when model calls stop.
- Chose strict server-side citation checks over trusting the model because invalid or missing sources should remove a claim before publication.
- Chose TF-IDF clustering over embeddings because it avoids remote cost and uses less memory on a small server.
- Chose SQLite FTS5 for Ask over a separate search service because the article corpus is small and already lives in SQLite.
- Chose local-first follows and saves with sync on sign-in over account-only state because reading and saved stories should work offline without registration.
- Chose append-only forecasts with a daily fingerprint and public misses over editable predictions because a track record is only worth something if it cannot be quietly fixed.

## Limits

- The current false-dispute rate is 5 of 21 model briefs, or 24%, after the server check.
- The configured feeds are in English.
- Articles have a 3-day retention window.
- The lexical judge cannot understand negation or paraphrase. It is a check, not a substitute for reading the cited text.
- The daily AI cap can force extractive briefs or leave other model-backed features unavailable.
- On the live demo, model answers for Ask are switched off; Ask shows the most relevant cited articles instead.
- Forecasts are new, so the track record has no settled results yet.
- Forecasts are estimates, not financial advice.
- Philippine data covers peso rates, weather and yearly inflation only; fuel prices and the stock exchange are left out (PDF-only or paid sources).

## Tech stack

**Client:** React, TypeScript, Vite, styled-components, and a service worker for the PWA.

**Server:** Laravel, PHP, SQLite, SQLite FTS5, and scheduled Artisan commands.

**AI:** Cloudflare Workers AI with Llama 3.3 70B, structured JSON output, and server-side validation.

**Hosting:** Laravel and React are served together; Cloudflare Workers run the brief, Ask, forecast, and settlement routes.

## Run it locally

Prepare the API:

```sh
cd server
cp .env.example .env
composer install
php artisan key:generate
php artisan migrate --seed
php artisan serve
```

The seed builds the demo research board from articles already in the database. On a fresh database, run `php artisan novum:ingest` and then `php artisan db:seed --class=BoardDemoSeeder`.

To fill the Philippine data page once (about two years of history; the scheduler keeps it current daily), run `php artisan novum:series`. Until it has run, each series shows "No data yet".

Set `APP_URL`, `DB_CONNECTION`, and `DB_DATABASE`. Model-backed briefs are optional. To enable them, set `NOVUM_AI_URL`, `NOVUM_AI_SECRET`, and `NOVUM_AI_TIMEOUT`. Ask also uses `NOVUM_ASK_URL` and `NOVUM_ASK_SECRET`. Never commit either environment file.

Start the client in another terminal:

```sh
cd client
cp .env.example .env
npm install
npm run dev
```

Set `VITE_URL_BACKEND` to the Laravel API URL.

## Tests

Run the server suite:

```sh
cd server
./vendor/bin/phpunit
```

It covers feed parsing and ingestion, clustering, brief and forecast validation, Ask retrieval, reader sync, public APIs, eval metrics, resolution, Brier scoring, and ledger fingerprints.

Run the client suite:

```sh
cd client
npm test
```

Vitest covers forecast wording and date labels, follows, personal-feed reasons, saved-story snapshots, and feed merging.

## What's next

- Add “Is X affected?” with cited exposure chains for companies, products, and places.
- Add public Philippine fuel, inflation, foreign-exchange, market, and weather data series.
